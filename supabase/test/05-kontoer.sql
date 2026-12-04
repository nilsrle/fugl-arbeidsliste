-- En forelder kan ikke fjerne sin egen konto eller gjøre seg selv til barn fra appen.
-- Da har familien alltid minst én forelder igjen. SQL Editor kan fortsatt alt.

set role authenticated;
select test.login('11111111-1111-1111-1111-111111111111');

select test.throws_with(
  $$delete from public.allowed_emails where email = 'nils@test.no'$$,
  'din egen konto',
  'Nils fjerner sin egen konto'
);
select test.throws_with(
  $$update public.allowed_emails set role = 'child', child_id = 'fugl' where email = 'nils@test.no'$$,
  'din egen konto',
  'Nils gjør seg selv til barn'
);
select test.ok(exists (select 1 from public.members where email = 'nils@test.no' and role = 'parent'), 'Nils er fortsatt forelder');

update public.allowed_emails set display_name = 'Nils L' where email = 'nils@test.no';
select test.ok((select display_name from public.allowed_emails where email = 'nils@test.no') = 'Nils L', 'Nils endrer sitt eget navn');
update public.allowed_emails set display_name = 'Nils' where email = 'nils@test.no';

insert into public.allowed_emails (email, role, display_name) values ('reserve@test.no', 'parent', 'Reserve');
delete from public.allowed_emails where email = 'reserve@test.no';
select test.ok(not exists (select 1 from public.allowed_emails where email = 'reserve@test.no'), 'Nils fjerner en annen forelder');

reset role;
select test.logout();

-- Uten innlogget bruker, som i SQL Editor.
select test.throws($$insert into public.allowed_emails (email, role, display_name) values ('uten-familie@test.no', 'parent', 'Uten familie')$$,
  'SQL Editor legger til en konto uten familie');
insert into public.allowed_emails (family_id, email, role, display_name) values ('f-1', 'reserve@test.no', 'parent', 'Reserve');
update public.allowed_emails set display_name = 'Reserve 2' where email = 'reserve@test.no';
delete from public.allowed_emails where email = 'reserve@test.no';
select test.ok(not exists (select 1 from public.allowed_emails where email = 'reserve@test.no'), 'SQL Editor endrer og fjerner en forelder');
