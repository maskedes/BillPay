
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://qpcajgjkqdgwonazgcpu.supabase.co';
const supabaseKey = 'sb_publishable_A237N5hzAB3d3TDL7drpXw_8kcrl765';
const supabase = createClient(supabaseUrl, supabaseKey);

async function check() {
    const { data, error } = await supabase.rpc('get_table_columns', { table_name: 'videos' });
    // if get_table_columns doesn't exist, try another way
    if (error) {
        const { data: cols, error: err } = await supabase.from('videos').select('*').limit(1);
        if (cols && cols.length > 0) {
            console.log('Columns in videos:', Object.keys(cols[0]));
        } else {
             console.log('No data in videos table or error:', err);
        }
    } else {
        console.log('Columns:', data);
    }
}

check();
