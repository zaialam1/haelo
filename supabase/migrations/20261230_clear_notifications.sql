-- "Clear all" in the notification window.
-- Lets people permanently delete their own notifications, and nobody else's.
-- The things a notification points to (connections, recommendations,
-- decorations, milestones, summaries) live in their own tables and stay put.

drop policy if exists "Users can delete own notifications"
  on public.notifications;

create policy "Users can delete own notifications"
  on public.notifications
  for delete
  using (auth.uid() = user_id);

grant delete on table public.notifications to authenticated;
