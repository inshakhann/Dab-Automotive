// Called only inside the disposable team-test schema.
module.exports=async function load(db,base,makeUser,serviceId){
 const os=require('node:os');
 if(!process.env.PGDATABASE.endsWith('_test')||!/^team_[a-f0-9]+$/.test((await db.query('SELECT current_schema() s')).rows[0].s))throw Error('Unsafe test database');
 await db.query(`INSERT INTO service_packages(name,description,price,estimated_duration)
   SELECT 'Test maintenance '||n,repeat('Synthetic service description ',5),100+n,30+n%90 FROM generate_series(1,499)n`);
 await db.query('INSERT INTO package_services SELECT package_id,$1 FROM service_packages ON CONFLICT DO NOTHING',[serviceId]);
 const users=await Promise.all(Array.from({length:100},()=>makeUser('customer')));
 await db.query('ANALYZE service_packages');
 await db.query('ANALYZE package_services');
 console.log('LOAD hardware',os.cpus()[0].model,os.cpus().length,Math.round(os.totalmem()/1073741824),'GiB',process.version);
 let failed=false;
 for(const path of ['/api/packages?limit=25&offset=25','/api/store/products','/api/store/orders']){
   const times=[];
   let errors=0;
   await Promise.all(users.map(async user=>{
     for(let i=0;i<5;i++){
       const start=performance.now();
       try{
         const response=await fetch(base+path,{headers:{Authorization:'Bearer '+user.token},signal:AbortSignal.timeout(10000)});
         const {data}=await response.json();
         if(!response.ok||!Array.isArray(data)||(path.includes('packages')&&(data.length!==25||data.some(p=>!p.services.length||!p.price||!p.estimated_duration))))errors++;
       }catch{errors++;}
       times.push(performance.now()-start);
     }
   }));
   times.sort((a,b)=>a-b);
   console.log('LOAD',path,times.length,'errors',errors,'p50/p95/p99/max',[.5,.95,.99,1].map(q=>Math.ceil(times[Math.ceil(q*times.length)-1])).join('/'),'over1s',times.filter(n=>n>1000).length);
   failed ||= errors>0 || times.at(-1)>1000;
 }
 if(failed)throw Error('Load threshold exceeded');
};
