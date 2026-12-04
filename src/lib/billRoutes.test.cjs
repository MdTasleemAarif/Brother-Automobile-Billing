const assert = require("node:assert/strict");
const { describe, it, beforeEach } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const { NextRequest } = require("next/server");

const root = path.resolve(__dirname, "../..");
let state;
const fake = {
  bill: {
    findUnique: async () => state.existing,
    findFirst: async () => state.target,
    create: async ({ data }) => {
      state.created = data;
      return { ...data, id: "new-document", createdAt: new Date(), updatedAt: new Date() };
    },
    update: async ({ where, data }) => {
      state.updated = data;
      return { ...(state.existing || state.created), ...data, id: where.id };
    },
  },
  part: { deleteMany: async () => ({ count: 0 }) },
  service: { deleteMany: async () => ({ count: 0 }) },
  $transaction: async (callback) => callback(fake),
};

const originalLoad = Module._load;
const originalResolve = Module._resolveFilename;
Module._load = function (request, parent, isMain) {
  if (request === "@/lib/prisma") return { prisma: fake };
  if (request === "@/lib/documentNumbers") return {
    isDocumentNumberTaken: async () => false,
    normalizeDocumentNumber: (value) => value.trim().toUpperCase(),
    reserveDocumentNumber: async () => "AUTO-2026-0022",
    isDocumentType: (value) => ["ESTIMATE", "PROFORMA", "TAX_INVOICE"].includes(value),
  };
  return originalLoad.call(this, request, parent, isMain);
};
Module._resolveFilename = function (request, parent, ...rest) {
  if (request.startsWith("@/")) request = path.join(root, "src", request.slice(2));
  return originalResolve.call(this, request, parent, ...rest);
};
const originalTs = require.extensions[".ts"];
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(
  fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }
).outputText, filename);
const create = require(path.join(root, "src/app/api/bills/route.ts")).POST;
const update = require(path.join(root, "src/app/api/bills/[id]/route.ts")).PUT;
const convert = require(path.join(root, "src/app/api/bills/[id]/convert/route.ts")).POST;
Module._load = originalLoad;
Module._resolveFilename = originalResolve;
if (originalTs) require.extensions[".ts"] = originalTs;
else delete require.extensions[".ts"];

const request = (method, body) => new NextRequest("http://localhost/api/bills/sample", {
  method, body: JSON.stringify(body), headers: { "Content-Type": "application/json" },
});
const params = { params: Promise.resolve({ id: "existing-document" }) };
function form() {
  return {
    documentType: "ESTIMATE", documentNumber: "EST-2026-0022", documentNumberAuto: true,
    date: "2026-12-04", customerName: "Sample Customer", vehicleNo: "AP00ZZ0000", vehicleName: "Sample Vehicle",
    garageContact: "8688401177", garageAltContact: "8374042537", customerPhone: "", companyMobile: "",
    companyGstin: "", claimNo: "  CLM/2026/001  ", gstRate: 18, pricingMode: "UNIT_PRICE",
    parts: [{ serialNo: 1, name: "Part", description: "Part", hsnSac: "87081090", gstRate: 18, quantity: 1, unitPrice: 1000, payableAmount: 900 }],
    services: [{ serialNo: 2, name: "Repair", description: "Denting", hsnSac: "998714", gstRate: 18, quantity: 1, unitPrice: 500, payableAmount: 450 }],
  };
}

describe("Claim No and pricing API contracts", () => {
  beforeEach(() => {
    state = { created: null, updated: null, target: null, existing: {
      ...form(), id: "existing-document", date: new Date("2026-12-04"), updatedAt: new Date("2026-12-04"),
      pricingMode: "LEGACY_PAYABLE", claimNo: "OLD-CLAIM", chainId: "existing-document",
    } };
  });

  it("saves a new claim number and bills from Unit Price only", async () => {
    const response = await create(request("POST", form()));
    assert.equal(response.status, 201);
    assert.equal(state.created.claimNo, "CLM/2026/001");
    assert.equal(state.created.pricingMode, "UNIT_PRICE");
    assert.equal(state.created.parts.create[0].payableAmount, 1000);
    assert.equal(state.created.services.create[0].payableAmount, 500);
  });

  it("keeps older clients compatible with legacy adjusted pricing", async () => {
    const body = form();
    delete body.pricingMode;
    delete body.claimNo;
    assert.equal((await create(request("POST", body))).status, 201);
    assert.equal(state.created.pricingMode, "LEGACY_PAYABLE");
    assert.equal(state.created.claimNo, null);
    assert.equal(state.created.parts.create[0].payableAmount, 900);
  });

  it("rejects a non-text claim number before writing", async () => {
    assert.equal((await create(request("POST", { ...form(), claimNo: 123 }))).status, 400);
    assert.equal(state.created, null);
  });

  it("preserves a claim number when an older edit request omits it", async () => {
    const body = { ...form(), pricingMode: "LEGACY_PAYABLE" };
    delete body.claimNo;
    assert.equal((await update(request("PUT", body), params)).status, 200);
    assert.equal(state.updated.claimNo, "OLD-CLAIM");
    assert.equal(state.updated.parts.create[0].payableAmount, 900);
  });

  it("allows editing and clearing an optional claim number", async () => {
    const body = { ...form(), pricingMode: "LEGACY_PAYABLE" };
    assert.equal((await update(request("PUT", body), params)).status, 200);
    assert.equal(state.updated.claimNo, "CLM/2026/001");
    assert.equal((await update(request("PUT", { ...body, claimNo: "  " }), params)).status, 200);
    assert.equal(state.updated.claimNo, null);
  });

  it("does not allow changing an issued bill's pricing mode", async () => {
    assert.equal((await update(request("PUT", form()), params)).status, 400);
    assert.equal(state.updated, null);
  });

  it("carries Claim No and adjusted rates through a legacy conversion", async () => {
    assert.equal((await convert(request("POST", { targetType: "PROFORMA" }), params)).status, 200);
    assert.equal(state.created.claimNo, "OLD-CLAIM");
    assert.equal(state.created.pricingMode, "LEGACY_PAYABLE");
    assert.equal(state.created.parts.create[0].unitPrice, 900);
    assert.equal(state.created.services.create[0].unitPrice, 450);
  });

  it("carries Claim No and Unit Price through both new-document conversions", async () => {
    state.existing.pricingMode = "UNIT_PRICE";
    for (const [source, targetType] of [["ESTIMATE", "PROFORMA"], ["PROFORMA", "TAX_INVOICE"]]) {
      state.existing.documentType = source;
      assert.equal((await convert(request("POST", { targetType }), params)).status, 200);
      assert.equal(state.created.claimNo, "OLD-CLAIM");
      assert.equal(state.created.pricingMode, "UNIT_PRICE");
      assert.equal(state.created.parts.create[0].unitPrice, 1000);
      assert.equal(state.created.services.create[0].unitPrice, 500);
    }
  });
});
