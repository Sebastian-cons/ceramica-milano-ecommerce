require('dotenv').config();
const path = require('path');
const express = require('express');
const products = require('./server/data/products');
const { insertRows, healthCheck } = require('./server/services/bigquery');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const PUBLIC = path.join(__dirname, 'public');


// Seguridad de la API - Ceramica Milano
app.use('/api', (req, res, next) => {
    const allowedOrigin = 'https://sebastian-cons.github.io';

    if (req.headers.origin === allowedOrigin) {
        res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Demo-Token');
        res.setHeader('Vary', 'Origin');
    }

    if (req.method === 'OPTIONS') {
        return res.sendStatus(204);
    }

    if (req.method === 'GET' && req.path === '/catalog') {
        return next();
    }

    
    // MILANO COMPRA DIRECTA
    if (
      process.env.ALLOW_DIRECT_PURCHASES === '1' &&
      req.method === 'POST' &&
      ['/purchase', '/purchases'].includes(req.path) &&
      !req.get('X-Demo-Token')
    ) {
      req.milanoDirectPurchase = true;
      return next();
    }

    const token = process.env.DEMO_TOKEN;
    const provided = req.get('X-Demo-Token');

    if (!token) {
        return res.status(503).json({
            ok: false,
            message: 'API pendiente de configuracion'
        });
    }

    if (provided !== token) {
        return res.status(401).json({
            ok: false,
            message: 'Acceso no autorizado'
        });
    }

    next();
});

app.use(express.json({ limit: '2mb' }));
app.use(express.static(PUBLIC));

app.get('/api/catalog', (_req, res) => res.json({ products }));

app.get('/api/health', async (_req, res) => {
  try {
    const ok = await healthCheck();
    res.json({ ok, bigquery: ok ? 'connected' : 'unknown' });
  } catch (error) {
    res.status(500).json({ ok: false, bigquery: 'error', message: error.message });
  }
});

let directPurchaseRequests = 0;
let directPurchaseUnits = 0;

app.post(['/api/purchases', '/api/purchase'], async (req, res) => {
  const started = Date.now();
  const body = req.body || {};
  const product = products.find(p => (String(p.id) === String(body.productId) || String(p.sku) === String(body.productId)));
  const quantity = Number(body.quantity);
  const customerName = String(body.customerName || '').trim();
  const customerEmail = String(body.customerEmail || '').trim();
  const selectedColor = String(body.color || '').trim();

  if (!product) return res.status(400).json({ ok: false, message: 'Producto inválido.' });
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10000) {
    return res.status(400).json({ ok: false, message: 'La cantidad debe estar entre 1 y 10,000.' });
  }
  if (!customerName || !customerEmail) {
    return res.status(400).json({ ok: false, message: 'Ingresa nombre y correo del cliente.' });
  }

  
  if (req.milanoDirectPurchase) {
    if (
      directPurchaseRequests >= 30 ||
      directPurchaseUnits + quantity > 10000
    ) {
      return res.status(429).json({
        ok: false,
        message: 'Limite de compras de la demo alcanzado.'
      });
    }

    directPurchaseRequests++;
    directPurchaseUnits += quantity;
  }

  const isWholesale = quantity >= product.prices.wholesaleMin;
  const unitPrice = isWholesale ? product.prices.wholesale : product.prices.retail;
  const now = new Date();
  const stamp = `${now.getTime()}-${Math.floor(Math.random() * 1000)}`;
  const testRunId = `TEST-WEB-${stamp}`;
  const orderId = `ORDER-${stamp}`;
  const batchSize = quantity >= 5000 ? 500 : 250;

  let successful = 0;
  let failed = 0;
  let batchNumber = 0;
  const errors = [];
  const batchDurationsMs = [];
  let unconfirmed = 0;

  try {
    for (let offset = 0; offset < quantity; offset += batchSize) {
      batchNumber += 1;
      const size = Math.min(batchSize, quantity - offset);
      const batchStarted = Date.now();
      const createdAt = new Date().toISOString();
      const rows = Array.from({ length: size }, (_, i) => {
        const item = offset + i + 1;
        return {
          transaction_id: `${orderId}-TX-${String(item).padStart(6, '0')}`,
          test_run_id: testRunId,
          order_id: orderId,
          customer_id: `WEB-${customerEmail.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18) || 'CLIENT'}`,
          customer_name: customerName,
          customer_email: customerEmail,
          product_id: String(product.id),
          product_name: product.name,
          product_category: product.category.toUpperCase(),
          quantity: 1,
          unit_price: unitPrice.toFixed(2),
          total_amount: unitPrice.toFixed(2),
          payment_method: String(body.paymentMethod || 'SIMULATED_WEB'),
          currency: 'PEN',
          transaction_status: 'SUCCESS',
          source_application: 'WEB_CERAMICA_MILANO',
          batch_number: batchNumber,
          created_at: createdAt,
          processed_at: new Date().toISOString(),
          response_time_ms: null,
          error_code: null,
          error_message: null
        };
      });

      try {
        const insertionStarted = performance.now();
        try {
          await insertRows('TRANSACTIONS', rows);
        } finally {
          batchDurationsMs.push(
            Math.round(performance.now() - insertionStarted)
          );
        }
        successful += size;
      } catch (error) {
        const failedIds = new Set(
          (Array.isArray(error.errors) ? error.errors : [])
            .map(item => item.row?.transaction_id)
            .filter(Boolean)
        );

        const validIds = new Set(rows.map(row => row.transaction_id));

        if (
          error.name === 'PartialFailureError' &&
          failedIds.size > 0 &&
          error.errors.every(item => validIds.has(item.row?.transaction_id))
        ) {
          failed += failedIds.size;
          successful += size - failedIds.size;
        } else {
          unconfirmed += size;
        }
        errors.push({ batchNumber, error });
      }

      const elapsed = Date.now() - started;
      const processed = successful + failed;
      await insertRows('LOAD_TEST_METRICS', [{
        test_run_id: testRunId,
        metric_id: `${testRunId}-M-${String(batchNumber).padStart(4, '0')}`,
        measured_at: new Date().toISOString(),
        elapsed_ms: elapsed,
        processed_records: processed,
        successful_records: successful,
        failed_records: failed,
        throughput_rps: elapsed > 0 ? Number((processed / (elapsed / 1000)).toFixed(2)) : 0,
        average_response_ms: batchDurationsMs.at(-1),
        maximum_response_ms: batchDurationsMs.at(-1),
        minimum_response_ms: batchDurationsMs.at(-1),
        batch_number: batchNumber,
        active_requests: 1,
        created_at: new Date().toISOString()
      }]);
    }

    for (let i = 0; i < errors.length; i++) {
      const item = errors[i];
      await insertRows('LOAD_TEST_ERRORS', [{
        test_run_id: testRunId,
        error_id: `${testRunId}-ERR-${i + 1}`,
        transaction_id: null,
        order_id: orderId,
        error_code: item.error.code ? String(item.error.code) : 'BIGQUERY_INSERT_ERROR',
        error_type: item.error.name || 'BigQueryError',
        error_message: String(item.error.message || item.error).slice(0, 900),
        stage: 'BIGQUERY_INSERT',
        batch_number: item.batchNumber,
        occurred_at: new Date().toISOString(),
        retry_attempt: 0,
        resolved: false,
        created_at: new Date().toISOString()
      }]);
    }

    const finished = Date.now();
    const durationMs = finished - started;
    const processed = successful + failed;
    const throughput = durationMs > 0 ? processed / (durationMs / 1000) : 0;
    const status = unconfirmed > 0 ? 'UNCONFIRMED' : failed === 0 ? 'SUCCESS' : (successful > 0 ? 'COMPLETED_WITH_ERRORS' : 'FAILED');

    await insertRows('LOAD_TEST_RUNS', [{
      test_run_id: testRunId,
      test_name: `Compra web ${orderId}`,
      test_type: quantity >= 10000 ? 'STRESS_WEB' : (isWholesale ? 'WHOLESALE_WEB' : 'RETAIL_WEB'),
      requested_records: quantity,
      processed_records: processed,
      successful_records: successful,
      failed_records: failed,
      started_at: new Date(started).toISOString(),
      finished_at: new Date(finished).toISOString(),
      duration_ms: durationMs,
      throughput_rps: Number(throughput.toFixed(2)),
      average_response_ms: batchDurationsMs.length ? Number((batchDurationsMs.reduce((a, b) => a + b, 0) / batchDurationsMs.length).toFixed(2)) : null,
      maximum_response_ms: batchDurationsMs.length ? Math.max(...batchDurationsMs) : null,
      minimum_response_ms: batchDurationsMs.length ? Math.min(...batchDurationsMs) : null,
      status,
      notes: `Compra ${isWholesale ? 'por mayor' : 'por menor'} desde la web. Producto: ${product.name}. Color: ${selectedColor || 'No especificado'}. Registros sin confirmar: ${unconfirmed}.`,
      created_at: new Date().toISOString()
    }]);

    res.status(failed === 0 && unconfirmed === 0 ? 201 : 207).json({
      ok: failed === 0 && unconfirmed === 0,
      orderId,
      testRunId,
      purchaseType: isWholesale ? 'wholesale' : 'retail',
      product: product.name,
      quantity,
      unitPrice,
      total: Number((unitPrice * quantity).toFixed(2)),
      successfulRecords: successful,
      failedRecords: failed,
      unconfirmedRecords: unconfirmed,
      durationMs,
      throughputRps: Number(throughput.toFixed(2)),
      status
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, message: error.message || 'Error interno procesando la compra.' });
  }
});

require("./server/admin-runs")(app);
require("./server/admin-sales")(app);

app.use((_req, res) => {res.sendFile(path.join(PUBLIC, 'index.html'));});

app.listen(PORT, () => {
  console.log(`Cerámica Milano: http://localhost:${PORT}`);
  console.log(`Health: http://localhost:${PORT}/api/health`);
});
