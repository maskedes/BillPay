
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://qpcajgjkqdgwonazgcpu.supabase.co';
const supabaseKey = 'sb_publishable_A237N5hzAB3d3TDL7drpXw_8kcrl765';
const supabase = createClient(supabaseUrl, supabaseKey);

async function check() {
    const { data, error } = await supabase.from('video_views').select('*').limit(1);
    console.log('video_views check:', data, error);
}

check();
