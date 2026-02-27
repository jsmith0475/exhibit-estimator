# Supabase Setup for Exhibit Estimator

## 1. Create Estimates Table

Run this SQL in Supabase SQL Editor:

```sql
-- Create estimates table
create table estimates (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  client_name text,
  show_name text,
  data jsonb not null default '{}',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Enable Row Level Security
alter table estimates enable row level security;

-- Create policy for users to manage their own estimates
create policy "Users manage own estimates" on estimates for all
  using (user_id = (current_setting('request.jwt.claims', true)::json->>'sub'));

-- Create updated_at trigger function
create or replace function update_updated_at_column()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- Create trigger to auto-update updated_at
create trigger update_estimates_updated_at before update on estimates
  for each row execute procedure update_updated_at_column();

-- Create index for faster queries
create index estimates_user_id_idx on estimates(user_id);
create index estimates_created_at_idx on estimates(created_at desc);
```

## 2. Configure Clerk JWT Template for Supabase

1. Go to your Clerk Dashboard
2. Navigate to "JWT Templates"
3. Click "New template"
4. Select "Supabase" as the template type
5. Name it: `supabase`
6. Add your Supabase JWT secret (found in Supabase Dashboard → Settings → API → JWT Secret)
7. Save the template

The template will automatically include:
- `sub`: User ID from Clerk
- `iat`: Issued at timestamp
- `exp`: Expiration timestamp

## 3. Environment Variables

Add these to your `.env.local` file:

```env
# Clerk
VITE_CLERK_PUBLISHABLE_KEY=pk_test_your_key_here

# Supabase
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key_here
```

## 4. Verify Setup

1. Sign up for a new account in your app
2. Create an estimate
3. Check Supabase dashboard to confirm the estimate was saved with the correct user_id
4. Sign out and sign in as a different user
5. Verify you only see your own estimates

## Security Notes

- Row Level Security ensures users can only access their own estimates
- The JWT template passes Clerk user IDs to Supabase securely
- Never expose your Supabase service role key in the frontend
- Always use the anon key for client-side operations