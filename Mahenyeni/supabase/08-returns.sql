-- Keep fulfilment, the invoice and the original delivery address intact.
-- Each request refers to an immutable line in the delivered order, even for
-- options that have since been removed. Only the server may call these functions.
begin;

alter table mahenyeni.orders
  add column return_cases jsonb not null default '[]'
    check (jsonb_typeof(return_cases) = 'array'),
  add column tracking_updated_at timestamptz;

-- Keep the existing checkout, quotation and dispatch transactions unchanged.
alter function public.mahenyeni_orders(text,jsonb) set schema mahenyeni;
revoke all on function mahenyeni.mahenyeni_orders(text,jsonb) from public,anon,authenticated;
grant execute on function mahenyeni.mahenyeni_orders(text,jsonb) to service_role;

create function public.mahenyeni_orders(op text, payload jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  o mahenyeni.orders%rowtype;
  cases jsonb;
  entry jsonb;
  event jsonb;
  item jsonb;
  position_in_order int;
  case_index int;
  qty int;
  used int;
  resell int;
  product_revision int;
  stock_result jsonb;
  decision text := payload->>'decision';
  note text := btrim(coalesce(payload->>'note',''));
  next_status text;
begin
  if op='summary' then
    return mahenyeni.mahenyeni_orders(op,payload) || jsonb_build_object(
      'open_returns', (select count(*) from mahenyeni.orders t
        cross join lateral jsonb_array_elements(t.return_cases) r
        where t.status='delivered' and r->>'status' in ('requested','approved','received'))
    );
  end if;

  if op in ('list','checkout','track','quote','accept','advance','cancel','void') then
    return mahenyeni.mahenyeni_orders(op,payload);
  end if;

  -- Lock the order for the whole operation. A second tab cannot receive the
  -- same item twice or submit another request against already claimed units.
  if op in ('request-return','withdraw-return') then
    select * into o from mahenyeni.orders where ticket=(payload->>'ticket')::uuid for update;
  elsif op in ('review-return','edit-tracking') then
    select * into o from mahenyeni.orders where number=payload->>'number' for update;
  else
    raise exception 'Unknown order action.';
  end if;
  if o.number is null then raise exception 'Order not found. Check your order details.'; end if;

  if op='edit-tracking' then
    if o.status<>'shipped' or o.shipping->>'kind'='collection' or
       o.tracking is distinct from payload->>'previous' then
      raise exception 'Delivery details changed. Refresh this order first.';
    end if;
    if coalesce(length(btrim(payload->>'tracking')),0) not between 1 and 100 then
      raise exception 'Enter the courier reference.';
    end if;
    update mahenyeni.orders set tracking=btrim(payload->>'tracking'),
      tracking_updated_at=now(), updated_at=now()
      where number=o.number returning * into o;
    return to_jsonb(o)-'ticket'-'customer';
  end if;

  if o.status<>'delivered' then
    raise exception 'Returns are available after delivery or collection.';
  end if;
  if length(note)>400 then raise exception 'Use a shorter message.'; end if;
  cases := o.return_cases;
  if op='request-return' then
    if jsonb_array_length(cases) is distinct from (payload->>'version')::int then
      raise exception 'This order has new returns. Refresh it before continuing.';
    end if;
    position_in_order := (payload->>'line')::int;
    qty := (payload->>'quantity')::int;
    item := o.items->position_in_order;
    if item is null or position_in_order<0 or qty is null or qty<1 or
       coalesce(payload->>'reason','') not in ('damaged','wrong','size','unwanted','other') then
      raise exception 'Select an item, quantity and reason.';
    end if;
    select coalesce(sum((c->>'quantity')::int),0) into used
      from jsonb_array_elements(cases) c
      where (c->>'line')::int=position_in_order and c->>'status' not in ('withdrawn','declined');
    if used+qty > (item->>'qty')::int then
      raise exception 'This quantity exceeds the units available to return.';
    end if;
    entry := jsonb_build_object('line',position_in_order,'quantity',qty,
      'reason',payload->>'reason','events','[]'::jsonb);
    case_index := jsonb_array_length(cases);
    next_status := 'requested';
  else
    case_index := (payload->>'index')::int;
    entry := cases->case_index;
    if entry is null or case_index<0 or entry->>'status' is distinct from payload->>'expected' then
      raise exception 'The return changed. Refresh this order first.';
    end if;
    if op='withdraw-return' and entry->>'status'='requested' then
      next_status := 'withdrawn';
    elsif op='review-return' and entry->>'status'='requested' and decision in ('approved','declined') then
      if note='' then raise exception 'Include instructions or explain the decision.'; end if;
      next_status := decision;
    elsif op='review-return' and entry->>'status'='approved' and decision='received' then
      resell := (payload->>'restock')::int;
      if resell is null or resell not between 0 and (entry->>'quantity')::int then
        raise exception 'Choose how many received units can be sold again.';
      end if;

      -- Use the normal inventory journal. Keep damaged items out of stock.
      -- A missing listing can still be received with zero units for resale.
      if resell>0 then
        item := o.items->((entry->>'line')::int);
        select revision into product_revision from mahenyeni.products
          where id=(item->>'id')::bigint for update;
        if not found or (item->>'tracked')::boolean is not true then
          raise exception 'This item cannot be restocked automatically. Enter zero and check Inventory.';
        end if;
        stock_result := public.mahenyeni_inventory('receive',jsonb_build_object(
          'id',item->'id','label',item->'label','quantity',resell,'revision',product_revision,
          'note','Return ' || o.number || ' / ' || (case_index+1)::text));
        if stock_result->>'saved' is distinct from 'true' then
          raise exception 'Check the option in Inventory or record receipt with zero units for resale.';
        end if;
      end if;
      entry := entry || jsonb_build_object('restocked',resell);
      next_status := 'received';
    elsif op='review-return' and entry->>'status'='received' and decision='resolved' then
      if note='' then raise exception 'Explain the outcome for the customer.'; end if;
      next_status := 'resolved';
    else
      raise exception 'This action is unavailable at the current return stage.';
    end if;
  end if;

  event := jsonb_build_object('status',next_status,'at',now(),'note',note);
  entry := entry || jsonb_build_object('status',next_status,'events',(entry->'events')||event);
  update mahenyeni.orders set updated_at=now(),
    return_cases=jsonb_set(cases,array[case_index::text],entry,true)
    where number=o.number returning * into o;
  return to_jsonb(o)-'ticket'-'customer';
exception when raise_exception then
  return jsonb_build_object('error',sqlerrm);
end;
$$;

revoke all on function public.mahenyeni_orders(text,jsonb) from public,anon,authenticated;
grant execute on function public.mahenyeni_orders(text,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
