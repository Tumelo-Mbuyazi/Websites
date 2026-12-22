import assert from 'node:assert/strict';

// Verify the actual settings form and the PostgreSQL routine together.
// Roll back the test transaction so checkout fixtures keep their original state.
export async function testSettingsSave({ db, openPage, until }) {
  await db.exec(`reset role;
    begin;
    create temporary table changes (category_id int);
    grant insert, select on changes to service_role;
    create function pg_temp.record_department() returns trigger language plpgsql as $$
    begin
      insert into pg_temp.changes values(new.id);
      return new;
    end;
    $$;
    create trigger watch_edits after update or insert on mahenyeni.departments
      for each row execute function pg_temp.record_department();
    set role service_role;`);

  const settings = async () =>
    (await db.query('select public.mahenyeni_settings() as result')).rows[0].result;
  const save = async (revision, config) =>
    (
      await db.query('select public.mahenyeni_configure($1,$2) as ok', [
        revision,
        JSON.stringify(config),
      ])
    ).rows[0].ok;
  const changed = async () =>
    (
      await db.query(
        'select distinct category_id from pg_temp.changes order by category_id',
      )
    ).rows.map((r) => r.category_id);
  const original = await settings();
  const { w, get } = openPage(true);
  await until(() => get('#sections button'));
  w.go('settings');
  get('#management .minor').click();
  get('#manageForm [name=tagline]').value = 'Settings save test';
  get('#manageForm [name=whatsapp]').value = '082 000 0000';
  get('#manageForm').requestSubmit();
  await until(() => !get('#manager').open);
  const saved = await settings();
  assert.equal(saved.revision, original.revision + 1);
  assert.equal(saved.config.tagline, 'Settings save test');
  assert.equal(saved.config.whatsapp, '27820000000');
  assert.deepEqual(saved.names, original.names);
  assert.deepEqual(await changed(), []);
  assert.equal(await save(original.revision, saved.config), false);
  w.close();

  // Swapping two unique names must not rewrite the remaining departments.
  const categories = saved.config.categories;
  [categories[0].name, categories[1].name] = [categories[1].name, categories[0].name];
  categories.push({ name: 'Test category', hidden: false, types: [] });
  assert.equal(await save(saved.revision, saved.config), true);
  assert.deepEqual(
    (await settings()).names,
    categories.map((c) => c.name),
  );
  assert.deepEqual(await changed(), [0, 1, original.names.length]);
  await db.exec('rollback; set role service_role;');
  console.log(
    'Settings form, unchanged departments, stale saves and category swaps passed.',
  );
}
