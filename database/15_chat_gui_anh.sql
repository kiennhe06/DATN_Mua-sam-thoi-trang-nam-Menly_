-- Cho phep tin nhan chat CSKH gui kem 1 anh.
-- content van la cot bat buoc truoc day (1-2000 ky tu) -> tin chi co anh,
-- khong co chu, se bi chan boi constraint cu. Noi long: duoc phep content
-- rong NEU co anh di kem.
alter table public.support_messages
  add column if not exists image_url text null;

alter table public.support_messages
  drop constraint if exists support_messages_content_check;

alter table public.support_messages
  add constraint support_messages_content_check
  check (
    (image_url is not null) or (char_length(trim(content)) between 1 and 2000)
  );

-- Doi content thanh duoc phep rong khi gui kem anh (truoc la "not null").
alter table public.support_messages
  alter column content drop not null;

alter table public.support_messages
  alter column content set default '';

-- Cap nhat preview "last_message" o danh sach hoi thoai: tin chi co anh thi
-- hien "[Hinh anh]" thay vi chuoi rong kho hieu.
create or replace function public.update_support_conversation_on_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.support_conversations
  set last_message = case
        when coalesce(trim(new.content), '') <> '' then new.content
        when new.image_url is not null then '[Hình ảnh]'
        else new.content
      end,
      last_message_at = new.created_at,
      unread_staff_count = unread_staff_count + case when new.sender_role = 'customer' then 1 else 0 end,
      unread_user_count = unread_user_count + case when new.sender_role in ('staff', 'admin') then 1 else 0 end,
      assigned_staff_id = case
        when new.sender_role in ('staff', 'admin') then new.sender_id
        else assigned_staff_id
      end
  where id = new.conversation_id;

  return new;
end;
$$;
