'use strict';
const crypto = require('node:crypto');
const { bigquery } = require('./services/bigquery');

module.exports = function registerSales(app) {
  let cache = null, cachedAt = 0, pending = null;
  const query = `
WITH run_types AS (
 SELECT test_run_id, IF(COUNT(DISTINCT test_type)=1, ANY_VALUE(test_type), 'OTHER') AS mode
 FROM \`proyecto-universidad-507221.PAYMENTS_STRESS_LAB.LOAD_TEST_RUNS\`
 WHERE created_at >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 8 DAY)
 GROUP BY test_run_id
), base AS (
 SELECT t.order_id, t.product_name, t.quantity, t.total_amount, t.currency,
        t.transaction_status, t.created_at, COALESCE(r.mode, 'OTHER') AS mode
 FROM \`proyecto-universidad-507221.PAYMENTS_STRESS_LAB.TRANSACTIONS\` t LEFT JOIN run_types r ON t.test_run_id = r.test_run_id
 WHERE t.created_at >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 7 DAY)
 AND source_application = 'WEB_CERAMICA_MILANO'
), clean AS (
 SELECT *, COALESCE(NULLIF(currency, ''), 'SIN MONEDA') AS moneda
 FROM base
), totals AS (
 SELECT moneda AS currency, COUNT(*) AS records,
 COUNTIF(transaction_status = 'SUCCESS') AS successful,
 COUNT(DISTINCT IF(transaction_status = 'SUCCESS', order_id, NULL)) AS orders,
 SUM(IF(transaction_status = 'SUCCESS', COALESCE(quantity,0),0)) AS units,
 CAST(SUM(IF(transaction_status = 'SUCCESS', COALESCE(total_amount,0),0)) AS STRING) AS amount
 FROM clean GROUP BY moneda
), modes AS (
 SELECT moneda AS currency, CASE WHEN mode IN ('RETAIL_WEB','WHOLESALE_WEB') THEN mode ELSE 'OTHER' END AS purchase_mode,
 COUNT(DISTINCT order_id) AS orders, SUM(COALESCE(quantity,0)) AS units,
 CAST(SUM(COALESCE(total_amount,0)) AS STRING) AS amount
 FROM clean WHERE transaction_status = 'SUCCESS' GROUP BY moneda, purchase_mode
), products AS (
 SELECT moneda AS currency, COALESCE(product_name,'Sin producto') AS product,
 SUM(COALESCE(quantity,0)) AS units, CAST(SUM(COALESCE(total_amount,0)) AS STRING) AS amount
 FROM clean WHERE transaction_status = 'SUCCESS'
 GROUP BY moneda, product ORDER BY units DESC, product LIMIT 100
), history AS (
 SELECT order_id, COALESCE(product_name,'Sin producto') AS product, moneda AS currency,
 transaction_status AS status, COUNT(*) AS records, SUM(COALESCE(quantity,0)) AS units,
 CAST(SUM(COALESCE(total_amount,0)) AS STRING) AS amount,
 CAST(MAX(created_at) AS STRING) AS created_at
 FROM clean GROUP BY order_id, product, moneda, status
 ORDER BY MAX(created_at) DESC, order_id LIMIT 100
)
SELECT TO_JSON_STRING(STRUCT(
 ARRAY(SELECT AS STRUCT * FROM totals ORDER BY currency) AS totals,
 ARRAY(SELECT AS STRUCT * FROM modes ORDER BY currency,purchase_mode) AS modes,
 ARRAY(SELECT AS STRUCT * FROM products ORDER BY units DESC, product) AS products,
 ARRAY(SELECT AS STRUCT * FROM history ORDER BY created_at DESC, order_id) AS history
)) AS payload`;
  app.get('/admin-api/sales', async (req,res) => {
    res.set('Cache-Control','no-store');
    const expected = process.env.ADMIN_TOKEN || '';
    const received = req.get('X-Admin-Token') || '';
    if (!expected) return res.status(404).json({ok:false,message:'Dashboard deshabilitado'});
    const a = Buffer.from(expected), b = Buffer.from(received);
    if (a.length !== b.length || !crypto.timingSafeEqual(a,b)) return res.status(401).json({ok:false,message:'Acceso no autorizado'});
    if (cache && Date.now()-cachedAt < 60000) return res.json(cache);
    try {
      if (!pending) pending = (async () => {
        const [job] = await bigquery.createQueryJob({query,location:'US',maximumBytesBilled:'20971520',useLegacySql:false});
        const [rows] = await job.getQueryResults();
        if (!rows[0] || typeof rows[0].payload !== 'string') throw new Error('Respuesta inesperada');
        const data = JSON.parse(rows[0].payload);
        cache = {ok:true,periodDays:7,updatedAt:new Date().toISOString(),...data};
        cachedAt = Date.now();
        return cache;
      })().finally(()=>{pending=null;});
      return res.json(await pending);
    } catch (err) {
      console.error('ADMIN SALES:',err.message);
      return res.status(500).json({ok:false,message:'No se pudo consultar compras. Revisa el log y el límite de 20 MiB.'});
    }
  });
};
