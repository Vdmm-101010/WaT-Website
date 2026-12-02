-- Switch WaT avatars to a private bucket.
-- Objects are served only through short-lived signed URLs and owner-scoped Storage RLS.

update storage.buckets
set public = false
where id = 'wat-avatars';
