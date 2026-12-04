-- Supabase Storage bucket & policies for Student Photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('student-photos', 'student-photos', true)
ON CONFLICT (id) DO NOTHING;

-- Allow public read access for homepage leaderboard & tournament displays
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Public read student photos'
    ) THEN
        CREATE POLICY "Public read student photos"
        ON storage.objects FOR SELECT
        TO anon, authenticated
        USING (bucket_id = 'student-photos');
    END IF;
END $$;
