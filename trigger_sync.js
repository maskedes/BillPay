
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://qpcajgjkqdgwonazgcpu.supabase.co';
const supabaseKey = 'sb_publishable_A237N5hzAB3d3TDL7drpXw_8kcrl765';
const supabase = createClient(supabaseUrl, supabaseKey);

async function sync() {
    console.log('Triggering sync-all...');
    const { data, error } = await supabase.functions.invoke('r2-manager', {
        body: { action: 'sync-all' }
    });
    console.log('Sync result:', data, error);
}

sync();
