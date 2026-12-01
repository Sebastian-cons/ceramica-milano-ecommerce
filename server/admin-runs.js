'use strict';
const crypto = require('node:crypto');
const {bigquery} = require('./services/bigquery');
module.exports = function registerRuns(app) {
  const prefix = '`proyecto-universidad-507221.PAYMENTS_STRESS_LAB.';
  const fields = `test_run_id,test_type,requested_records,processed_records,successful_records,failed_records,duration_ms,throughput_rps,average_response_ms,maximum_response_ms,minimum_response_ms,status,FORMAT_TIMESTAMP('%Y-%m-%dT%H:%M:%E3SZ',created_at,'UTC') AS created_at`;
  const query = `SELECT ${fields} FROM ${prefix}LOAD_TEST_RUNS\` ORDER BY created_at DESC,test_run_id LIMIT 20001`;
  let cache=null, cachedAt=0, pending=null;
  function auth(req,res){
    res.set('Cache-Control','no-store');
    const a=Buffer.from(process.env.ADMIN_TOKEN||''),b=Buffer.from(req.get('X-Admin-Token')||'');
    if(!a.length){res.status(503).json({ok:false,message:'Dashboard no configurado'});return false;}
    if(a.length!==b.length||!crypto.timingSafeEqual(a,b)){res.status(401).json({ok:false,message:'Acceso no autorizado'});return false;}
    return true;
  }
  async function runQuery(sql,params){
    const [job]=await bigquery.createQueryJob({query:sql,location:'US',maximumBytesBilled:'20971520',useLegacySql:false,...(params?{params}:{})});
    const [rows]=await job.getQueryResults();return rows;
  }
  app.get('/admin-api/runs',async(req,res)=>{
    if(!auth(req,res))return;
    try{
      if(cache&&Date.now()-cachedAt<30000)return res.json(cache);
      if(!pending)pending=(async()=>{
        const rows=await runQuery(query);
        if(rows.length>20000)return {ok:false,message:'Historial superior a 20,000 ejecuciones. Se requiere paginación de servidor; no se muestran totales parciales.'};
        cache={ok:true,periodDays:null,totalRuns:rows.length,runs:rows,updatedAt:new Date().toISOString()};cachedAt=Date.now();return cache;
      })().finally(()=>{pending=null;});
      const result=await pending;return res.status(result.ok?200:422).json(result);
    }catch(err){console.error('ADMIN RUNS:',err.message);return res.status(500).json({ok:false,message:'No se pudo consultar el historial (límite de 20 MiB por consulta).'});}
  });
  const details = new Map();let detailPending=null;
  app.get('/admin-api/run-detail',async(req,res)=>{
    if(!auth(req,res))return;
    const id=req.query.id;
    if(typeof id!=='string'||!id.length||id.length>180)return res.status(400).json({ok:false,message:'Identificador inválido'});
    const saved=details.get(id);if(saved&&Date.now()-saved.at<30000)return res.json(saved.data);
    if(detailPending)return res.status(429).json({ok:false,message:'Hay otra verificación en curso. Intenta nuevamente.'});
    detailPending=id;
    try{
      const sql=`SELECT COUNT(*) AS stored_rows,COUNT(DISTINCT NULLIF(transaction_id,'')) AS distinct_transactions,COUNTIF(transaction_id IS NULL OR transaction_id='') AS missing_ids,COUNTIF(transaction_status='SUCCESS') AS stored_success,COUNTIF(transaction_status='FAILED') AS stored_failed,COALESCE(SUM(quantity),0) AS stored_units FROM ${prefix}TRANSACTIONS\` WHERE test_run_id=@id`;
      const rows=await runQuery(sql,{id});const data={ok:true,id,detail:rows[0],updatedAt:new Date().toISOString()};
      if(details.size>=20)details.delete(details.keys().next().value);details.set(id,{at:Date.now(),data});return res.json(data);
    }catch(err){console.error('ADMIN DETAIL:',err.message);return res.status(500).json({ok:false,message:'No se pudo verificar TRANSACTIONS (límite de 20 MiB por consulta).'});}
    finally{detailPending=null;}
  });
};
