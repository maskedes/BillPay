
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://qpcajgjkqdgwonazgcpu.supabase.co';
const supabaseKey = 'sb_publishable_A237N5hzAB3d3TDL7drpXw_8kcrl765';
const supabase = createClient(supabaseUrl, supabaseKey);

async function check() {
    const { data, error } = await supabase
        .from('videos')
        .select('id, caption, views_count, user_id')
        .limit(10);
    
    if (error) {
        console.error('Error:', error);
    } else {
        console.log('Videos Data:');
        data.forEach(v => {
            console.log(`- ${v.caption} (${v.id}): Views = ${v.views_count}, User = ${v.user_id}`);
        });
    }
}

check();
