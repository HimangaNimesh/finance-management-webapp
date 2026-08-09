import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function test() {
  const { data, error } = await supabase
    .from('transactions')
    .select('amount, type, category_id, category:categories(name, parent_category_id, parent:categories(name))')
    .limit(1)

  console.log(JSON.stringify(data, null, 2))
  console.log(error)
}

test()
