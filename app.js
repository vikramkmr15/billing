// ─── Company Config (pre-filled, editable via Settings) ──────────────────────
const COMPANY = {
  name: "NITISH TRADERS",
  address: "WARD NO.05, PS- BIND, POST-SAKSOHRA,\nPANCH- TANIPUR, BLOCK- BIND, Madan Chak, Nalanda, Bihar, 803213",
  gstin: "10IMMPK5000A1ZT",
  state: "Bihar",
  stateCode: "10",
  pan: "IMMPK5000A",
  bank: "STATE BANK OF INDIA",
  accountNo: "42799846597",
  branch: "BIND (BIHAR)",
  ifsc: "SBIN0018818",
  jurisdiction: "Nalanda",
};

// ─── Invoice Number Management ────────────────────────────────────────────────
function getCurrentFY() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 1-indexed
  const fy = month >= 4 ? `${year}-${String(year + 1).slice(2)}` : `${year - 1}-${String(year).slice(2)}`;
  return fy;
}

function getNextInvoiceNumber() {
  const fy = getCurrentFY();
  const key = `invoice_seq_${fy}`;
  const seq = parseInt(localStorage.getItem(key) || "70", 10) + 1;
  localStorage.setItem(key, seq);
  return `NT/${fy}/${seq}`;
}

function peekInvoiceNumber() {
  const fy = getCurrentFY();
  const key = `invoice_seq_${fy}`;
  const seq = parseInt(localStorage.getItem(key) || "70", 10) + 1;
  return `NT/${fy}/${seq}`;
}

// ─── Amount In Words (Indian System) ─────────────────────────────────────────
const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
  "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
  "Seventeen", "Eighteen", "Nineteen"];
const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function numToWords(n) {
  if (n === 0) return "Zero";
  if (n < 20) return ones[n];
  if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? " " + ones[n % 10] : "");
  if (n < 1000) return ones[Math.floor(n / 100)] + " Hundred" + (n % 100 ? " " + numToWords(n % 100) : "");
  if (n < 100000) return numToWords(Math.floor(n / 1000)) + " Thousand" + (n % 1000 ? " " + numToWords(n % 1000) : "");
  if (n < 10000000) return numToWords(Math.floor(n / 100000)) + " Lakh" + (n % 100000 ? " " + numToWords(n % 100000) : "");
  return numToWords(Math.floor(n / 10000000)) + " Crore" + (n % 10000000 ? " " + numToWords(n % 10000000) : "");
}

function amountInWords(amount) {
  const rupees = Math.floor(amount);
  const paise = Math.round((amount - rupees) * 100);
  let words = numToWords(rupees);
  if (paise > 0) {
    words += " and " + numToWords(paise) + " Paise";
  }
  return words + " Only";
}

// ─── Format Numbers Indian Style ──────────────────────────────────────────────
function formatIndian(num) {
  if (isNaN(num)) return "0.00";
  const fixed = parseFloat(num).toFixed(2);
  const [intPart, decPart] = fixed.split(".");
  let result = "";
  const n = intPart.length;
  if (n <= 3) {
    result = intPart;
  } else {
    result = intPart.slice(-3);
    let remaining = intPart.slice(0, n - 3);
    while (remaining.length > 0) {
      result = remaining.slice(-2) + "," + result;
      remaining = remaining.slice(0, remaining.length - 2);
    }
    if (result.startsWith(",")) result = result.slice(1);
  }
  return result + "." + decPart;
}

// ─── Item Row Management ──────────────────────────────────────────────────────
let rowCount = 0;

function addItemRow(data = {}) {
  rowCount++;
  const tbody = document.getElementById("items-tbody");
  const tr = document.createElement("tr");
  tr.dataset.row = rowCount;
  tr.innerHTML = `
    <td class="sno">${rowCount}</td>
    <td><input type="text" class="item-desc" placeholder="Description of Goods" value="${data.desc || ""}"></td>
    <td><input type="text" class="item-hsn" placeholder="HSN/SAC" value="${data.hsn || ""}"></td>
    <td><input type="text" class="item-uom" placeholder="NOS/KG/MT" value="${data.uom || "NOS"}"></td>
    <td><input type="number" class="item-qty" placeholder="0" value="${data.qty || ""}" min="0" step="any"></td>
    <td><input type="number" class="item-rate" placeholder="0.00" value="${data.rate || ""}" min="0" step="any"></td>
    <td class="item-amount">0.00</td>
    <td class="row-actions"><button class="btn-remove-row" onclick="removeRow(this)" title="Remove">✕</button></td>
  `;
  tbody.appendChild(tr);
  tr.querySelectorAll("input").forEach(inp => inp.addEventListener("input", recalculate));
  if (data.qty && data.rate) recalculate();
}

function removeRow(btn) {
  const tr = btn.closest("tr");
  tr.remove();
  renumberRows();
  recalculate();
}

function renumberRows() {
  document.querySelectorAll("#items-tbody tr").forEach((tr, i) => {
    tr.querySelector(".sno").textContent = i + 1;
  });
}

// ─── Recalculate All Totals ───────────────────────────────────────────────────
function recalculate() {
  let subtotal = 0;
  document.querySelectorAll("#items-tbody tr").forEach(tr => {
    const qty = parseFloat(tr.querySelector(".item-qty").value) || 0;
    const rate = parseFloat(tr.querySelector(".item-rate").value) || 0;
    const amount = qty * rate;
    tr.querySelector(".item-amount").textContent = formatIndian(amount);
    subtotal += amount;
  });

  const totalGSTRate = parseFloat(document.getElementById("gst-rate").value) || 18;
  const halfRate = totalGSTRate / 2;          // CGST rate = SGST rate = half of total
  const cgst = subtotal * halfRate / 100;
  const sgst = subtotal * halfRate / 100;
  const total = subtotal + cgst + sgst;

  document.getElementById("subtotal").textContent = formatIndian(subtotal);
  document.getElementById("cgst-label").textContent = `CGST @ ${halfRate}%`;
  document.getElementById("cgst-amount").textContent = formatIndian(cgst);
  document.getElementById("sgst-label").textContent = `SGST @ ${halfRate}%`;
  document.getElementById("sgst-amount").textContent = formatIndian(sgst);
  document.getElementById("grand-total").textContent = formatIndian(total);
  document.getElementById("amount-words").textContent = amountInWords(total);

  // Tax summary
  const taxTotal = cgst + sgst;
  document.getElementById("tax-taxable").textContent = formatIndian(subtotal);
  document.getElementById("tax-cgst-rate").textContent = halfRate + "%";
  document.getElementById("tax-cgst-amt").textContent = formatIndian(cgst);
  document.getElementById("tax-sgst-rate").textContent = halfRate + "%";
  document.getElementById("tax-sgst-amt").textContent = formatIndian(sgst);
  document.getElementById("tax-total-amt").textContent = formatIndian(total);
  document.getElementById("tax-total-taxable").textContent = formatIndian(subtotal);
  document.getElementById("tax-total-cgst-amt").textContent = formatIndian(cgst);
  document.getElementById("tax-total-sgst-amt").textContent = formatIndian(sgst);
  document.getElementById("tax-grand-total").textContent = formatIndian(total);
  document.getElementById("tax-amount-words").textContent = amountInWords(taxTotal);
}

// ─── Get Unique HSN Codes from Items ─────────────────────────────────────────
function getHSNSummary() {
  const map = {};
  document.querySelectorAll("#items-tbody tr").forEach(tr => {
    const hsn = tr.querySelector(".item-hsn").value.trim() || "-";
    const qty = parseFloat(tr.querySelector(".item-qty").value) || 0;
    const rate = parseFloat(tr.querySelector(".item-rate").value) || 0;
    const amount = qty * rate;
    if (!map[hsn]) map[hsn] = 0;
    map[hsn] += amount;
  });
  return map;
}

// ─── Generate Invoice (Print Preview) ────────────────────────────────────────
function generateInvoice() {
  // Gather form values
  const invoiceNo = document.getElementById("invoice-no").value.trim();
  const invoiceDate = document.getElementById("invoice-date").value;
  const paymentMode = document.getElementById("payment-mode").value.trim();
  const buyerOrderNo = document.getElementById("buyer-order-no").value.trim();
  const buyerOrderDate = document.getElementById("buyer-order-date").value;
  const dispatchDoc = document.getElementById("dispatch-doc").value.trim();
  const dispatchedThrough = document.getElementById("dispatched-through").value.trim();
  const destination = document.getElementById("destination").value.trim();

  const consigneeName = document.getElementById("consignee-name").value.trim();
  const consigneeAddr = document.getElementById("consignee-addr").value.trim();
  const consigneeGST = document.getElementById("consignee-gst").value.trim();
  const siteAddr = document.getElementById("site-addr").value.trim();
  const siteGST = document.getElementById("site-gst").value.trim();

  const totalGSTRate = parseFloat(document.getElementById("gst-rate").value) || 18;
  const halfRate = totalGSTRate / 2;   // CGST = SGST = half of total GST

  // Build items
  let itemsHTML = "";
  let subtotal = 0;
  let sno = 0;
  document.querySelectorAll("#items-tbody tr").forEach(tr => {
    sno++;
    const desc = tr.querySelector(".item-desc").value.trim();
    const hsn = tr.querySelector(".item-hsn").value.trim();
    const uom = tr.querySelector(".item-uom").value.trim();
    const qty = parseFloat(tr.querySelector(".item-qty").value) || 0;
    const rate = parseFloat(tr.querySelector(".item-rate").value) || 0;
    const amount = qty * rate;
    subtotal += amount;
    itemsHTML += `
      <tr>
        <td>${sno}</td>
        <td>${desc}</td>
        <td>${hsn}</td>
        <td>${uom}</td>
        <td>${qty} ${uom}</td>
        <td>${formatIndian(rate)}</td>
        <td>${formatIndian(amount)}</td>
      </tr>`;
  });

  const cgst = subtotal * halfRate / 100;
  const sgst = subtotal * halfRate / 100;
  const total = subtotal + cgst + sgst;
  const taxTotal = cgst + sgst;

  // HSN summary rows
  const hsnMap = getHSNSummary();
  let hsnRows = "";
  Object.entries(hsnMap).forEach(([hsn, taxable]) => {
    const hsnCgst = taxable * halfRate / 100;
    const hsnSgst = taxable * halfRate / 100;
    const hsnTotal = taxable + hsnCgst + hsnSgst;
    hsnRows += `
      <tr>
        <td>${hsn}</td>
        <td>${formatIndian(taxable)}</td>
        <td>${halfRate}%</td>
        <td>${formatIndian(hsnCgst)}</td>
        <td>${halfRate}%</td>
        <td>${formatIndian(hsnSgst)}</td>
        <td>${formatIndian(hsnTotal)}</td>
      </tr>`;
  });

  // Format date
  const dateStr = invoiceDate ? formatDate(invoiceDate) : "";
  const buyerDateStr = buyerOrderDate ? formatDate(buyerOrderDate) : "";

  const invoiceHTML = buildInvoiceHTML({
    invoiceNo, dateStr, paymentMode, buyerOrderNo, buyerDateStr,
    dispatchDoc, dispatchedThrough, destination,
    consigneeName, consigneeAddr, consigneeGST, siteAddr, siteGST,
    itemsHTML, subtotal, cgst, sgst, total, taxTotal,
    gstRate: halfRate,   // pass the per-component rate (half of total)
    hsnRows
  });

  const printWin = window.open("", "_blank", "width=900,height=900");
  printWin.document.write(invoiceHTML);
  printWin.document.close();
  printWin.focus();
  setTimeout(() => printWin.print(), 800);

  // Save invoice number
  localStorage.setItem(`invoice_seq_${getCurrentFY()}`, parseInt(invoiceNo.split("/").pop(), 10));
  // Set next invoice number preview
  document.getElementById("invoice-no").value = peekInvoiceNumber();

  // ── Auto-save customer to address book ──
  const custName = document.getElementById("consignee-name").value.trim();
  if (custName) {
    saveCustomer({
      name: custName,
      address: document.getElementById("consignee-addr").value.trim(),
      gstin: document.getElementById("consignee-gst").value.trim(),
      siteAddr: document.getElementById("site-addr").value.trim(),
      siteGstin: document.getElementById("site-gst").value.trim(),
    });
  }

  // ── Auto-save to CSV database ──
  const items = [];
  document.querySelectorAll("#items-tbody tr").forEach(tr => {
    items.push({
      desc: tr.querySelector(".item-desc").value.trim(),
      hsn: tr.querySelector(".item-hsn").value.trim(),
      uom: tr.querySelector(".item-uom").value.trim(),
      qty: parseFloat(tr.querySelector(".item-qty").value) || 0,
      rate: parseFloat(tr.querySelector(".item-rate").value) || 0,
    });
  });

  const tGST = parseFloat(document.getElementById("gst-rate").value) || 18;
  const hRate = tGST / 2;
  const sub = items.reduce((s, i) => s + i.qty * i.rate, 0);

  saveInvoiceToCSV({
    invoiceNo,
    date: document.getElementById("invoice-date").value,
    customerName: document.getElementById("consignee-name").value.trim(),
    address: document.getElementById("consignee-addr").value.trim(),
    gstin: document.getElementById("consignee-gst").value.trim(),
    paymentMode: document.getElementById("payment-mode").value.trim(),
    destination: document.getElementById("destination").value.trim(),
    items,
    subtotal: sub,
    cgstRate: hRate,
    cgst: sub * hRate / 100,
    sgstRate: hRate,
    sgst: sub * hRate / 100,
    total: sub + sub * tGST / 100,
  });
}

function formatDate(dateStr) {
  const d = new Date(dateStr);
  const dd = String(d.getDate()).padStart(2, "0");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${dd}-${months[d.getMonth()]}-${d.getFullYear()}`;
}

// ─── Build Invoice HTML ───────────────────────────────────────────────────────
function buildInvoiceHTML(d) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Tax Invoice - ${d.invoiceNo}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Arial, sans-serif; font-size: 11px; color: #000; background: #fff; }
  .invoice-wrapper { width: 195mm; margin: 5mm auto; border: 1.5px solid #000; }
  h1.title { text-align: center; font-size: 14px; padding: 6px; border-bottom: 1.5px solid #000; letter-spacing: 2px; }

  /* Grid Sections */
  .section { display: grid; border-bottom: 1.5px solid #000; }
  .section.two-col { grid-template-columns: 1fr 1fr; }
  .section.invoice-meta { grid-template-columns: 1fr 1fr; }
  .cell { padding: 5px 7px; }
  .cell-border-right { border-right: 1.5px solid #000; }
  .cell-border-bottom { border-bottom: 1px solid #000; }
  .company-name { font-size: 14px; font-weight: bold; }
  .label { font-size: 9.5px; color: #333; }
  .bold { font-weight: bold; }

  /* Meta right grid */
  .meta-right { display: grid; grid-template-columns: 1fr 1fr; }
  .meta-cell { padding: 4px 7px; border-bottom: 1px solid #000; }
  .meta-cell:nth-child(odd) { border-right: 1px solid #000; }

  /* Items Table */
  .items-table { width: 100%; border-collapse: collapse; }
  .items-table th, .items-table td { border: 1px solid #000; padding: 4px 5px; text-align: center; }
  .items-table th { font-weight: bold; background: #f5f5f5; }
  .items-table td:nth-child(2) { text-align: left; }
  .items-table td:last-child { text-align: right; }
  .items-table td:nth-child(6) { text-align: right; }

  /* Totals */
  .totals-section { border-bottom: 1.5px solid #000; }
  .total-row { display: flex; justify-content: space-between; padding: 2px 7px; }
  .total-row.bold { font-weight: bold; font-size: 12px; border-top: 1.5px solid #000; padding-top: 4px; }
  .amount-words { padding: 5px 7px; font-weight: bold; border-top: 1px solid #000; font-size: 10.5px; }

  /* Tax Summary */
  .tax-table { width: 100%; border-collapse: collapse; }
  .tax-table th, .tax-table td { border: 1px solid #000; padding: 4px 6px; text-align: center; font-size: 10.5px; }
  .tax-table th { background: #f5f5f5; font-weight: bold; }
  .tax-amount-words { padding: 5px 7px; font-size: 10.5px; border-top: 1px solid #000; }

  /* Footer */
  .footer-section { display: grid; grid-template-columns: 1fr 1fr; border-top: 1.5px solid #000; }
  .decl-cell { padding: 7px; border-right: 1.5px solid #000; font-size: 10px; }
  .bank-cell { padding: 7px; }
  .decl-title { font-weight: bold; margin-bottom: 4px; font-size: 11px; }
  .bank-title { font-weight: bold; margin-bottom: 4px; font-size: 11px; }
  .sign-area { text-align: right; margin-top: 30px; font-weight: bold; font-size: 11px; }
  ol { padding-left: 16px; }
  ol li { margin-bottom: 3px; line-height: 1.4; }

  @media print {
    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .invoice-wrapper { margin: 0; border: 1.5px solid #000; width: 100%; }
    @page { size: A4 portrait; margin: 8mm; }
  }
</style>
</head>
<body>
<div class="invoice-wrapper">

  <h1 class="title">TAX - INVOICE</h1>

  <!-- Seller + Invoice Meta -->
  <div class="section two-col" style="border-bottom:1.5px solid #000;">
    <div class="cell cell-border-right">
      <div class="company-name">${COMPANY.name}</div>
      <div style="margin-top:3px;line-height:1.5;">${COMPANY.address.replace(/\n/g, "<br>")}</div>
      <div style="margin-top:3px;"><strong>GSTIN/UIN :</strong> ${COMPANY.gstin}</div>
      <div><strong>State Name :</strong> ${COMPANY.state}, <strong>Code :</strong> ${COMPANY.stateCode}</div>
    </div>
    <div>
      <div class="meta-right">
        <div class="meta-cell label">Inovice No.</div>
        <div class="meta-cell label">Dated</div>
        <div class="meta-cell bold">${d.invoiceNo}</div>
        <div class="meta-cell bold">${d.dateStr}</div>
        <div class="meta-cell label">Delivery Note</div>
        <div class="meta-cell label">Mode/Terms of Payment</div>
        <div class="meta-cell"></div>
        <div class="meta-cell bold">${d.paymentMode || "RTGS/NEFT"}</div>
        <div class="meta-cell label">Buyer's Order No.</div>
        <div class="meta-cell label">Dated</div>
        <div class="meta-cell">${d.buyerOrderNo}</div>
        <div class="meta-cell">${d.buyerDateStr}</div>
        <div class="meta-cell label">Dispatch Doc No.</div>
        <div class="meta-cell label">Delivery Note Date</div>
        <div class="meta-cell">${d.dispatchDoc}</div>
        <div class="meta-cell"></div>
        <div class="meta-cell label">Dispatched through</div>
        <div class="meta-cell label">Destination</div>
        <div class="meta-cell">${d.dispatchedThrough}</div>
        <div class="meta-cell">${d.destination}</div>
      </div>
    </div>
  </div>

  <!-- Consignee -->
  <div class="section two-col" style="border-bottom:1.5px solid #000;">
    <div class="cell cell-border-right" style="min-height:80px;">
      <div class="label">Consignee (Bill to)</div>
      <div class="bold" style="margin-top:2px;font-size:12px;">${d.consigneeName}</div>
      <div style="margin-top:3px;line-height:1.5;">${d.consigneeAddr.replace(/\n/g, "<br>")}</div>
      ${d.consigneeGST ? `<div style="margin-top:3px;"><strong>GSTIN/UIN:</strong> ${d.consigneeGST}</div>` : ""}
    </div>
    <div class="cell" style="min-height:80px;"></div>
  </div>

  <!-- Site -->
  <div class="section" style="border-bottom:1.5px solid #000; padding:6px 7px; line-height:1.6;">
    <div class="label">Consignee (Site):</div>
    <div>${(d.siteAddr || d.consigneeAddr).replace(/\n/g, "<br>")}</div>
    ${d.siteGST ? `<div><strong>GSTIN/UIN:</strong> ${d.siteGST}</div>` : ""}
  </div>

  <!-- Items Table -->
  <div style="border-bottom:1.5px solid #000;">
    <table class="items-table">
      <thead>
        <tr>
          <th style="width:35px;">S.No</th>
          <th>Description of Goods</th>
          <th style="width:80px;">HSN/SAC</th>
          <th style="width:50px;">UOM</th>
          <th style="width:80px;">Quantity</th>
          <th style="width:65px;">Rate</th>
          <th style="width:90px;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${d.itemsHTML}
        <tr>
          <td colspan="6" style="text-align:right;font-weight:bold;">Total</td>
          <td style="text-align:right;font-weight:bold;">${formatIndian(d.subtotal)}</td>
        </tr>
        <tr>
          <td colspan="6" style="text-align:left;padding-left:10px;">CGST @ ${d.gstRate}%</td>
          <td style="text-align:right;">${formatIndian(d.cgst)}</td>
        </tr>
        <tr>
          <td colspan="6" style="text-align:left;padding-left:10px;">SGST @ ${d.gstRate}%</td>
          <td style="text-align:right;">${formatIndian(d.sgst)}</td>
        </tr>
        <tr>
          <td colspan="6" style="text-align:center;font-weight:bold;font-size:12px;">TOTAL</td>
          <td style="text-align:right;font-weight:bold;font-size:12px;">${formatIndian(d.total)}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- Amount in Words -->
  <div class="amount-words" style="border-bottom:1.5px solid #000;">
    Amount Chargeable (in Words) :${amountInWords(d.total)}
  </div>

  <!-- Tax Summary -->
  <div style="border-bottom:1.5px solid #000;">
    <table class="tax-table">
      <thead>
        <tr>
          <th rowspan="2">HSN/SAC</th>
          <th rowspan="2">Taxable Value</th>
          <th colspan="2">CGST</th>
          <th colspan="2">SGST</th>
          <th rowspan="2">Total Tax Amount</th>
        </tr>
        <tr>
          <th>Rate</th>
          <th>Amount</th>
          <th>Rate</th>
          <th>Amount</th>
        </tr>
      </thead>
      <tbody>
        ${d.hsnRows}
        <tr style="font-weight:bold;">
          <td>TOTAL</td>
          <td>${formatIndian(d.subtotal)}</td>
          <td></td>
          <td>${formatIndian(d.cgst)}</td>
          <td></td>
          <td>${formatIndian(d.sgst)}</td>
          <td>${formatIndian(d.total)}</td>
        </tr>
      </tbody>
    </table>
    <div class="tax-amount-words">
      Tax amount (in words) :${amountInWords(d.taxTotal)}
    </div>
  </div>

  <!-- Footer: Declaration + Bank + Signature -->
  <div class="footer-section">
    <div class="decl-cell">
      <div class="decl-title">Declaration</div>
      <ol>
        <li>We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.</li>
        <li>Goods once sold will not be taken back unless defective.</li>
        <li>All disputes are subject to ${COMPANY.jurisdiction} jurisdiction.</li>
        <li>Interest @ 24% p.a. Charged if payment not made within due date.</li>
      </ol>
      <div style="margin-top:6px;"><strong>Company's PAN :</strong> ${COMPANY.pan}</div>
    </div>
    <div class="bank-cell">
      <div class="bank-title">Company bank Details</div>
      <div><strong>Bank Name</strong> &nbsp;&nbsp;: ${COMPANY.bank}</div>
      <div style="margin-top:3px;"><strong>A/C No.</strong> &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ${COMPANY.accountNo}</div>
      <div style="margin-top:3px;"><strong>Branch &amp; IFS Code :</strong> ${COMPANY.branch} &amp; ${COMPANY.ifsc}</div>
      <div class="sign-area">
        For -M/s &nbsp; ${COMPANY.name}<br><br><br>
        <span style="font-weight:normal;font-size:10px;">Authorised Signatory</span>
      </div>
    </div>
  </div>

</div>
</body>
</html>`;
}

// ─── Settings Modal ───────────────────────────────────────────────────────────
function openSettings() {
  document.getElementById("set-name").value = COMPANY.name;
  document.getElementById("set-address").value = COMPANY.address;
  document.getElementById("set-gstin").value = COMPANY.gstin;
  document.getElementById("set-state").value = COMPANY.state;
  document.getElementById("set-state-code").value = COMPANY.stateCode;
  document.getElementById("set-pan").value = COMPANY.pan;
  document.getElementById("set-bank").value = COMPANY.bank;
  document.getElementById("set-account").value = COMPANY.accountNo;
  document.getElementById("set-branch").value = COMPANY.branch;
  document.getElementById("set-ifsc").value = COMPANY.ifsc;
  document.getElementById("set-jurisdiction").value = COMPANY.jurisdiction;
  document.getElementById("settings-modal").classList.add("open");
}

function closeSettings() {
  document.getElementById("settings-modal").classList.remove("open");
}

function saveSettings() {
  COMPANY.name = document.getElementById("set-name").value.trim();
  COMPANY.address = document.getElementById("set-address").value.trim();
  COMPANY.gstin = document.getElementById("set-gstin").value.trim();
  COMPANY.state = document.getElementById("set-state").value.trim();
  COMPANY.stateCode = document.getElementById("set-state-code").value.trim();
  COMPANY.pan = document.getElementById("set-pan").value.trim();
  COMPANY.bank = document.getElementById("set-bank").value.trim();
  COMPANY.accountNo = document.getElementById("set-account").value.trim();
  COMPANY.branch = document.getElementById("set-branch").value.trim();
  COMPANY.ifsc = document.getElementById("set-ifsc").value.trim();
  COMPANY.jurisdiction = document.getElementById("set-jurisdiction").value.trim();
  localStorage.setItem("company_config", JSON.stringify(COMPANY));
  updateCompanyDisplay();
  closeSettings();
}

function loadCompanyConfig() {
  const saved = localStorage.getItem("company_config");
  if (saved) {
    Object.assign(COMPANY, JSON.parse(saved));
  }
}

function updateCompanyDisplay() {
  document.getElementById("display-company-name").textContent = COMPANY.name;
  document.getElementById("display-company-gstin").textContent = COMPANY.gstin;
}

// ─── Customer Address Book ───────────────────────────────────────────────────
const CUST_KEY = "nitish_customers";

function loadCustomers() {
  try { return JSON.parse(localStorage.getItem(CUST_KEY) || "[]"); }
  catch { return []; }
}

function saveCustomer(data) {
  if (!data.name) return;
  const customers = loadCustomers();
  const idx = customers.findIndex(c => c.name.toLowerCase() === data.name.toLowerCase());
  if (idx >= 0) {
    customers[idx] = { ...customers[idx], ...data }; // update existing
  } else {
    customers.push(data); // new customer
  }
  customers.sort((a, b) => a.name.localeCompare(b.name));
  localStorage.setItem(CUST_KEY, JSON.stringify(customers));
  refreshCustomerDropdown();
}

function fillCustomerDetails(name) {
  const customers = loadCustomers();
  const cust = customers.find(c => c.name === name);
  if (!cust) return;
  document.getElementById("consignee-name").value = cust.name || "";
  document.getElementById("consignee-addr").value = cust.address || "";
  document.getElementById("consignee-gst").value = cust.gstin || "";
  document.getElementById("site-addr").value = cust.siteAddr || "";
  document.getElementById("site-gst").value = cust.siteGstin || "";
}

function deleteCustomer(name) {
  if (!name) { alert("Please select a customer first."); return; }
  if (!confirm(`Delete "${name}" from saved customers?`)) return;
  const customers = loadCustomers().filter(c => c.name !== name);
  localStorage.setItem(CUST_KEY, JSON.stringify(customers));
  refreshCustomerDropdown();
  // clear form
  document.getElementById("customer-select").value = "";
}

function refreshCustomerDropdown() {
  const sel = document.getElementById("customer-select");
  if (!sel) return;
  const customers = loadCustomers();
  const prev = sel.value;
  sel.innerHTML = `<option value="">── Select Saved Customer ──</option>`
    + customers.map(c => `<option value="${c.name.replace(/"/g, '&quot;')}">${c.name}</option>`).join("");
  if (prev) sel.value = prev;

  // update count badge
  const badge = document.getElementById("cust-count");
  if (badge) badge.textContent = customers.length + " saved";
}

// ─── CSV Database ────────────────────────────────────────────────────────────
const CSV_KEY = "nitish_invoices_csv";

const CSV_HEADERS = [
  "Invoice No", "Date", "Customer Name", "Billing Address", "Customer GSTIN",
  "Item Description", "HSN/SAC", "UOM", "Qty", "Rate",
  "Subtotal", "CGST Rate", "CGST Amount", "SGST Rate", "SGST Amount", "Grand Total",
  "Payment Mode", "Destination"
];

function escapeCSV(val) {
  if (val === null || val === undefined) return "";
  const str = String(val).replace(/"/g, '""');
  return str.includes(",") || str.includes("\n") || str.includes('"') ? `"${str}"` : str;
}

function saveInvoiceToCSV(invoiceData) {
  const existing = localStorage.getItem(CSV_KEY) || "";
  const rows = [];

  // One row per item
  invoiceData.items.forEach((item, idx) => {
    const row = [
      idx === 0 ? invoiceData.invoiceNo : "",
      idx === 0 ? invoiceData.date : "",
      idx === 0 ? invoiceData.customerName : "",
      idx === 0 ? invoiceData.address : "",
      idx === 0 ? invoiceData.gstin : "",
      item.desc,
      item.hsn,
      item.uom,
      item.qty,
      item.rate,
      idx === 0 ? invoiceData.subtotal.toFixed(2) : "",
      idx === 0 ? invoiceData.cgstRate + "%" : "",
      idx === 0 ? invoiceData.cgst.toFixed(2) : "",
      idx === 0 ? invoiceData.sgstRate + "%" : "",
      idx === 0 ? invoiceData.sgst.toFixed(2) : "",
      idx === 0 ? invoiceData.total.toFixed(2) : "",
      idx === 0 ? invoiceData.paymentMode : "",
      idx === 0 ? invoiceData.destination : "",
    ];
    rows.push(row.map(escapeCSV).join(","));
  });

  const newRows = rows.join("\n");
  const updated = existing ? existing + "\n" + newRows : newRows;
  localStorage.setItem(CSV_KEY, updated);

  updateInvoiceCount();
}

function exportAllCSV() {
  const data = localStorage.getItem(CSV_KEY) || "";
  if (!data.trim()) {
    alert("No invoices saved yet! Generate an invoice first.");
    return;
  }
  const csvContent = CSV_HEADERS.join(",") + "\n" + data;
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const today = new Date().toISOString().split("T")[0];
  a.download = `NITISH_TRADERS_Invoices_${today}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function clearAllCSV() {
  if (!confirm("Are you sure you want to DELETE all saved invoice records? This cannot be undone.")) return;
  localStorage.removeItem(CSV_KEY);
  updateInvoiceCount();
  alert("All records cleared.");
}

function updateInvoiceCount() {
  const data = localStorage.getItem(CSV_KEY) || "";
  const count = data.trim() ? data.trim().split("\n").length : 0;
  const el = document.getElementById("csv-invoice-count");
  if (el) el.textContent = count + " rows saved";
}

// ─── Init ─────────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  loadCompanyConfig();
  updateCompanyDisplay();

  // Set today's date
  const today = new Date().toISOString().split("T")[0];
  document.getElementById("invoice-date").value = today;

  // Set invoice number
  document.getElementById("invoice-no").value = peekInvoiceNumber();

  // GST rate change
  document.getElementById("gst-rate").addEventListener("change", recalculate);

  // Add first blank row
  addItemRow();

  // Add row button
  document.getElementById("btn-add-row").addEventListener("click", () => addItemRow());

  // Generate button
  document.getElementById("btn-generate").addEventListener("click", generateInvoice);

  // Settings
  document.getElementById("btn-settings").addEventListener("click", openSettings);
  document.getElementById("btn-close-settings").addEventListener("click", closeSettings);
  document.getElementById("btn-save-settings").addEventListener("click", saveSettings);

  // CSV
  document.getElementById("btn-export-csv").addEventListener("click", exportAllCSV);
  document.getElementById("btn-clear-csv").addEventListener("click", clearAllCSV);
  updateInvoiceCount();

  // Customer dropdown
  refreshCustomerDropdown();
  document.getElementById("customer-select").addEventListener("change", function () {
    if (this.value) fillCustomerDetails(this.value);
  });
  document.getElementById("btn-delete-customer").addEventListener("click", function () {
    deleteCustomer(document.getElementById("customer-select").value);
  });
});
