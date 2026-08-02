
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://qpcajgjkqdgwonazgcpu.supabase.co';
const supabaseKey = 'sb_publishable_A237N5hzAB3d3TDL7drpXw_8kcrl765';
const supabase = createClient(supabaseUrl, supabaseKey);

async function check() {
    const { data, error } = await supabase.from('videos').select('count', { count: 'exact' });
    console.log('Videos count:', data, error);
    
    const { data: vids } = await supabase.from('videos').select('*').limit(5);
    console.log('Sample videos:', vids);
}

check();
