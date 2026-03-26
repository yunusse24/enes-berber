import { createClient } from '@supabase/supabase-js'

// Buradaki URL ve KEY'i kendi yeni Supabase projenin Project Settings -> API kısmından alıp buraya yapıştır.
const supabaseUrl = 'https://ggjdtbviyhbiyvmjzuix.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdnamR0YnZpeWhiaXl2bWp6dWl4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ1MDM5NTIsImV4cCI6MjA5MDA3OTk1Mn0.3WOjKOgk641mLRu3ESr1Dsu5H4IuQy6zIhAiOUcLXR4'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)