
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://qpcajgjkqdgwonazgcpu.supabase.co';
const supabaseKey = 'sb_publishable_A237N5hzAB3d3TDL7drpXw_8kcrl765';
const supabase = createClient(supabaseUrl, supabaseKey);

async function check() {
    console.log('--- Likes Table ---');
    const { data: likes, error: lErr } = await supabase.from('likes').select('*').limit(1);
    console.log('Likes:', likes, lErr);

    console.log('--- Notifications Table ---');
    const { data: notifs, error: nErr } = await supabase.from('notifications').select('*').limit(1);
    console.log('Notifications:', notifs, nErr);
}

check();
