// A document belongs to a single saved event. Reopening it never creates an
// order, changes its price or touches inventory. Dates use South African time.
function orderPapers(order) {
  const event = (status) => order.history.find((item) => item.status === status);
  const quote = event('quoted');
  const sale = event('confirmed');
  const cancelled = order.status === 'cancelled';
  const reference = order.number.replace(/^MH-/, '');
  const papers = {
    record: {
      title: 'Order record',
      number: order.number,
      date: order.created_at,
      state: orderStatus(order),
    },
  };

  if (quote) {
    papers.quote = {
      title: 'Quotation',
      number: 'QT-' + reference,
      date: quote.at,
      state: cancelled ? 'Cancelled' : sale ? 'Accepted' : 'Awaiting acceptance',
    };
  }
  if (sale) {
    papers.invoice = {
      title: 'Invoice',
      number: 'INV-' + reference,
      date: sale.at,
      state: cancelled ? 'Void' : 'Issued',
    };
  }
  return papers;
}

function documentActions(order) {
  const papers = orderPapers(order);
  return `<div class="paper-actions" role="group" aria-label="Order documents">
    ${['invoice', 'quote', 'record']
      .filter((key) => papers[key])
      .map(
        (key) => `
      <button type="button" data-paper="${key}">${papers[key].title}</button>
    `,
      )
      .join('')}
  </div>`;
}

// The HTML file and print frame share one script-free document. Only allow
// specific fields through. Never copy the checkout dialog or private code.
function paperHTML(order, key, css, owner = false, sample = false) {
  const paper = orderPapers(order)[key];
  if (!paper) throw Error('This document is not available for the order.');
  const money = (amount) => (amount == null ? 'Pending' : orderMoney(amount));
  const { items, delivery, total } = order;
  const subtotal = items.some((i) => i.price == null)
    ? null
    : items.reduce((cents, i) => cents + Math.round(i.price * 100) * i.qty, 0) / 100;
  const cancelled = order.status === 'cancelled';
  const address = owner ? order.customer : null;
  const contacts = [config.email, config.whatsapp && '+' + config.whatsapp]
    .filter(Boolean)
    .map(esc)
    .join(' · ');
  const note = cancelled
    ? 'This order was cancelled. Do not use this document to request payment.'
    : key === 'quote'
      ? paper.state === 'Accepted'
        ? 'This quotation was accepted. Refer to the invoice for the confirmed order.'
        : 'Accept this quotation in My orders to confirm availability and reserve your items.'
      : key === 'invoice'
        ? 'Arrange payment directly with Mahenyeni. This invoice does not confirm payment.'
        : order.status === 'requested'
          ? 'Prices or delivery charges are still pending. Stock has not been reserved.'
          : 'This record shows the order history. Payment is handled separately.';

  // Reuse the store artwork, including its gold-to-teal gradient.
  const logo = document.querySelector('header .logo svg')?.outerHTML || '';
  return `<!doctype html>
    <html lang="en"><head>
      <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
      <meta name="referrer" content="no-referrer">
      <title>Mahenyeni · ${paper.title} ${esc(paper.number)}</title>
      <style>${css}</style>
    </head><body>
    ${sample ? '<div class="sample">Example only · No order was placed</div>' : ''}
    <header>
      <div><div class="brand">${logo}Mahenyeni</div>
        ${contacts ? '<p>' + contacts + '</p>' : ''}
      </div>
      <div class="identity">
        <h1>${paper.title}</h1> <strong>${esc(paper.number)}</strong>
      </div>
    </header>
    <section class="details">
      <div><small>${key === 'record' ? 'Placed' : 'Issued'} · SAST</small>
        <b>${orderTime(paper.date)}</b></div>
      <div><small>Order number</small> <b>${esc(order.number)}</b></div>
      <div><small>Status</small> <b class="${cancelled ? 'void' : 'state'}">${paper.state}</b></div>
    </section>
    ${
      address
        ? `<section class="client">
      <small>${key === 'record' ? 'Delivery details' : 'Prepared for'}</small>
      <strong>${esc(address.name)}</strong>
      <p>${[address.point, address.street, address.suburb, address.city, address.province, address.postal].filter(Boolean).map(esc).join(', ')}</p>
      ${key === 'record' ? '<p>' + [address.phone, address.email].filter(Boolean).map(esc).join(' · ') + '</p>' : ''}
    </section>`
        : ''
    }
    <table aria-label="Order items">
      <thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead>
      <tbody>${items
        .map(
          (i) => `<tr>
        <td>${esc(i.name)}${i.label ? '<span>' + esc(i.label) + '</span>' : ''}</td>
        <td>${i.qty}</td><td>${money(i.price)}</td>
        <td>${money(i.price == null ? null : (Math.round(i.price * 100) * i.qty) / 100)}</td>
      </tr>`,
        )
        .join('')}</tbody>
    </table>
    <section class="amounts">
      <div><span>Subtotal</span> <b>${money(subtotal)}</b></div>
      <div><span>${esc(serviceLabel(order.shipping))}</span> <b>${delivery === 0 ? 'Free' : money(delivery)}</b></div>
      <div><b>${cancelled ? 'Original total' : 'Total'} (ZAR)</b> <b>${money(total)}</b></div>
    </section>
    ${
      key === 'record'
        ? `<section class="history"><h2>Order history</h2>
      ${order.history
        .map(
          (item) => `<div><b>${orderStatus(order, item.status)}</b>
        <time>${orderTime(item.at)}</time></div>`,
        )
        .join('')}
      ${order.tracking ? '<p>Courier reference · ' + esc(order.tracking) + '</p>' : ''}
    </section>`
        : ''
    }
    <footer class="${cancelled ? 'void' : ''}">${note}</footer>
    </body></html>`;
}

let paperStyles;
async function previewPaper(order, key, owner = false, sample = false, refreshGuest) {
  const paper = orderPapers(order)[key];
  if (!paper) return;
  const viewer = document.createElement('dialog');
  viewer.id = 'paperViewer';
  viewer.setAttribute('aria-label', paper.title + ' preview');
  viewer.innerHTML = `<div class="paper-bar">
    <button type="button" class="paper-close" autofocus>Close</button>
    <button type="button" class="paper-save" disabled>Save HTML</button>
    <button type="button" class="paper-print" disabled>Print / Save PDF</button>
  </div>
  <div role="status">Preparing ${paper.title.toLowerCase()}…</div>
  <iframe title="${paper.title} preview" hidden></iframe>`;
  document.body.appendChild(viewer);
  viewer.querySelector('.paper-close').onclick = () => viewer.close();
  viewer.onclose = () => viewer.remove();
  viewer.showModal();

  const status = viewer.querySelector('[role=status]');
  try {
    if (!paperStyles) {
      const response = await fetch('paper.css');
      if (!response.ok) throw Error();
      paperStyles = await response.text();
    }
    // A customer may accept or cancel on another device. Revalidate the
    // original order before making a printable copy, even on an old tab.
    let latest = order;
    if (!sample) {
      latest = owner
        ? (await sendOrder('list', {}, true)).orders.find(
            (item) => item.number === order.number,
          )
        : await refreshGuest();
    }
    if (!viewer.open || !viewer.isConnected) return;
    if (!latest || latest.number !== order.number) throw Error();
    const html = paperHTML(latest, key, paperStyles, owner, sample);
    const frame = viewer.querySelector('iframe');
    const print = viewer.querySelector('.paper-print');
    const save = viewer.querySelector('.paper-save');
    // Print just this isolated sheet, even if another dialog is open behind it.
    frame.onload = () => {
      print.disabled = false;
      status.textContent = 'To save a PDF, choose Save as PDF in the print window.';
    };
    frame.srcdoc = html;
    frame.hidden = false;
    print.onclick = () => {
      frame.contentWindow.focus();
      frame.contentWindow.print();
    };
    save.disabled = false;
    save.onclick = () => {
      const file = new Blob([html], { type: 'text/html;charset=utf-8' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = 'Mahenyeni-' + paper.number + '.html';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    };
  } catch {
    status.textContent = 'Could not load this document. Close the preview and try again.';
  }
}

function bindPapers(container, order, owner = false, refreshGuest) {
  container.querySelectorAll('[data-paper]').forEach((button) => {
    button.onclick = () =>
      previewPaper(order, button.dataset.paper, owner, false, refreshGuest);
  });
}
