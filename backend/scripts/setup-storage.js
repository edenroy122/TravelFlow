require('dotenv').config({ path: require('node:path').join(__dirname, '../.env'), quiet: true });
require('../src/utils/documentStorage').ensureBucket()
    .then(() => console.log('Supabase private document bucket is ready.'))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
