const assert = require("node:assert/strict");
const { describe, it } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const originalHooks = {};
for (const extension of [".ts", ".tsx"]) {
  originalHooks[extension] = require.extensions[extension];
  require.extensions[extension] = (module, filename) => module._compile(
    ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.React,
        esModuleInterop: true,
      },
    }).outputText,
    filename
  );
}
let BillPdf;
let BRAND_ASSETS;
try {
  ({ BillPdf } = require("./BillPdf.tsx"));
  ({ BRAND_ASSETS } = require("../brandAssets.ts"));
} finally {
  for (const extension of [".ts", ".tsx"]) {
    if (originalHooks[extension]) require.extensions[extension] = originalHooks[extension];
    else delete require.extensions[extension];
  }
}

function findPdfComponent(node, name, matchesProps = () => true) {
  if (!node || typeof node !== "object") return null;
  if (node.type?.name === name && matchesProps(node.props)) return node.type(node.props);
  for (const child of [].concat(node.props?.children || [])) {
    const result = findPdfComponent(child, name, matchesProps);
    if (result) return result;
  }
  return null;
}

function text(node) {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node !== "object") return String(node);
  if (Array.isArray(node)) return node.map(text).join("");
  return text(node.props?.children);
}

function fixture(documentType = "ESTIMATE", pricingMode = "UNIT_PRICE") {
  return {
    documentType, pricingMode, documentNumber: "EST-2026-0023", date: new Date("2026-12-04"),
    garageName: "INDIAN CAR CARE", garageAddress: "Sample Address", garageGstin: "37BXRPS3286D1ZV",
    garageContact: "9876543210", garageAltContact: "", garageEmail: "garage@example.test",
    customerName: "Testing", customerPhone: "9876543210", customerEmail: "customer@example.test",
    vehicleName: "Hero", vehicleNo: "AP31FF9656", kilometer: 56233, color: "Red", fuel: "PETROL",
    advisorName: "Irfan", serviceType: "Body Shop", companyGstin: "22AAAAA0000A1Z5", claimNo: "CLM/001",
    gstRate: 18, parts: [], services: [],
  };
}

describe("PDF logo sizing", () => {
  for (const documentType of ["ESTIMATE", "PROFORMA", "TAX_INVOICE"]) {
    it(`enlarges the ${documentType} logo while keeping the heading centered`, () => {
      for (const logoBase64 of ["test-logo", null]) {
        const document = BillPdf({ bill: fixture(documentType), logoBase64 });
        const header = document.props.children.props.children[2];
        const logo = header.props.children[0];
        assert.equal(logo.props.style.width, 96);
        assert.equal(logo.props.style.height, 62);
        assert.equal(header.props.children[2].props.style.width, 96);
        if (logoBase64) assert.equal(logo.props.style.objectFit, "cover");
      }
    });
  }
});

describe("PDF customer and document details", () => {
  for (const documentType of ["ESTIMATE", "PROFORMA", "TAX_INVOICE"]) {
    it(`aligns metadata and lists the vehicle number below the model for ${documentType}`, () => {
      const info = findPdfComponent(BillPdf({ bill: fixture(documentType) }), "InfoBlock");
      assert.ok(info);
      const [numberRow, advisorRow, customerDetails] = info.props.children[1].props.children;
      assert.deepEqual(advisorRow.props.style, numberRow.props.style);
      assert.equal(advisorRow.props.children.length, 2);
      for (let index = 0; index < 2; index++) {
        assert.deepEqual(advisorRow.props.children[index].props.style, numberRow.props.children[index].props.style);
      }
      assert.match(text(advisorRow), /Advisor Name: IrfanService Type: Body Shop/);
      assert.doesNotMatch(text(advisorRow), /Vehicle No:/);
      const labels = ["Customer :", "Vehicle No:", "Vehicle Model:", "Kilometer:", "Color :", "Fuel:", "PH:", "Email:"];
      const details = text(customerDetails);
      let previous = -1;
      for (const label of labels) {
        const position = details.indexOf(label);
        assert.ok(position > previous, `${label} must follow the preceding detail`);
        previous = position;
      }
      assert.equal(text(info).split("Vehicle No:").length - 1, 1);
      assert.match(details, /Vehicle No: AP31FF9656Vehicle Model: Hero/);
      const vehicleNumber = customerDetails.props.children.find(child => text(child).startsWith("Vehicle No:"));
      assert.equal(vehicleNumber.props.children[1].props.style.fontSize, 9.4);
      assert.equal(vehicleNumber.props.children[1].props.style.fontFamily, "Times-Bold");
      assert.ok(text(info).indexOf("Claim No: CLM/001") > text(info).indexOf("GSTIN: 22AAAAA0000A1Z5"));
    });
  }

  it("preserves the previous metadata and vehicle labels for legacy filed bills", () => {
    const info = findPdfComponent(BillPdf({ bill: fixture("ESTIMATE", "LEGACY_PAYABLE") }), "InfoBlock");
    const [, advisorRow, customerDetails] = info.props.children[1].props.children;
    assert.match(text(advisorRow), /Vehicle No: AP31FF9656Advisor Name: IrfanService Type: Body Shop/);
    assert.match(text(customerDetails), /Vehicle: Hero/);
    assert.doesNotMatch(text(customerDetails), /Vehicle Model:|Vehicle No:/);
  });
});

describe("PDF garage contact", () => {
  for (const documentType of ["ESTIMATE", "PROFORMA", "TAX_INVOICE"]) {
    it(`shows only the saved primary contact on current-format ${documentType} PDFs`, () => {
      const bill = { ...fixture(documentType), garageContact: "9666572795", garageAltContact: "8374042537" };
      const info = findPdfComponent(BillPdf({ bill }), "InfoBlock");
      const garageDetails = text(info.props.children[0].props.children[0]);
      assert.match(garageDetails, /Contact: 9666572795Email:/);
      assert.doesNotMatch(garageDetails, /8374042537| \/ /);
    });
  }

  it("preserves both saved contact numbers on legacy filed bills", () => {
    const bill = { ...fixture("ESTIMATE", "LEGACY_PAYABLE"), garageContact: "8688401177", garageAltContact: "8374042537" };
    const info = findPdfComponent(BillPdf({ bill }), "InfoBlock");
    assert.match(text(info.props.children[0].props.children[0]), /Contact: 8688401177 \/ 8374042537Email:/);
  });
});

describe("PDF tax summary borders", () => {
  const style = node => Object.assign({}, ...[].concat(node.props.style));

  for (const documentType of ["ESTIMATE", "PROFORMA", "TAX_INVOICE"]) {
    it(`keeps the grid joined across every ${documentType} tax-summary row`, () => {
      const table = findPdfComponent(BillPdf({ bill: fixture(documentType) }), "TaxSummaryTable");
      assert.equal(table.props.wrap, false);
      const rows = table.props.children;
      assert.equal(rows.length, 3);
      const widths = rows[0].props.children.map(cell => style(cell).width);
      for (const row of rows) {
        assert.equal(style(row).alignItems, "stretch");
        assert.deepEqual(row.props.children.map(cell => style(cell).width), widths);
        row.props.children.slice(0, -1).forEach(cell => {
          assert.equal(style(cell).borderRightWidth, 1);
          assert.equal(style(cell).justifyContent, "center");
        });
      }
      assert.equal(style(rows[0]).borderBottomWidth, 1);
      assert.equal(style(rows[2]).borderTopWidth, 1);
    });
  }
});

describe("PDF parts and labour subtotal alignment", () => {
  for (const documentType of ["ESTIMATE", "PROFORMA", "TAX_INVOICE"]) {
    for (const pricingMode of ["UNIT_PRICE", "LEGACY_PAYABLE"]) {
      it(`continues the Quantity/Unit Price divider into both ${documentType} ${pricingMode} totals`, () => {
        const row = { serialNo: 1, name: "Sample", description: "Part", hsnSac: "87081090", gstRate: 18, quantity: 1, unitPrice: 600, payableAmount: 600 };
        const document = BillPdf({ bill: { ...fixture(documentType, pricingMode), parts: [row], services: [{ ...row, serialNo: 2 }] } });

        for (const [name, label] of [["PartsTable", "Parts Total"], ["ServicesTable", "Labour Total"]]) {
          const table = findPdfComponent(document, name);
          const cols = table.props.children[0].props.children.map(cell => cell.props.col);
          const firstPrice = cols.findIndex(col => col.key === "unitPrice");
          assert.ok(firstPrice > 0);
          assert.equal(cols[firstPrice - 1].key, "quantity");
          const width = cols.slice(firstPrice).reduce((sum, col) => sum + col.w, 0);
          const total = cols.reduce((sum, col) => sum + col.w, 0);
          const subtotal = findPdfComponent(document, "SubtotalBlock", props => props.label === label);
          assert.equal(subtotal.props.wrap, false);
          const panel = subtotal.props.children[1];
          const style = Object.assign({}, ...panel.props.style);
          assert.equal(style.width, `${(width / total) * 100}%`);
          assert.equal(style.borderLeftWidth, 1);
          for (const item of panel.props.children) {
            const rowStyle = Object.assign({}, ...[].concat(item.props.style));
            assert.equal(rowStyle.justifyContent, "space-between");
          }
        }
      });
    }
  }
});

describe("Replacement branding assets", () => {
  const publicDirectory = path.resolve(__dirname, "../../../public");
  const fileFor = (url) => path.join(publicDirectory, new URL(url, "http://localhost").pathname);

  it("uses existing, versioned PNG images including the replacement login image", () => {
    for (const [name, url] of Object.entries(BRAND_ASSETS)) {
      assert.ok(new URL(url, "http://localhost").searchParams.get("v"));
      assert.ok(fs.existsSync(fileFor(url)), `${name} must exist`);
      if (name !== "manifest") {
        assert.equal(fs.readFileSync(fileFor(url)).subarray(1, 4).toString(), "PNG");
      }
    }
  });

  it("keeps install and Apple icons at their declared dimensions", () => {
    for (const [name, size] of [["icon192", 192], ["icon512", 512], ["appleIcon", 180]]) {
      const buffer = fs.readFileSync(fileFor(BRAND_ASSETS[name]));
      assert.equal(buffer.readUInt32BE(16), size);
      assert.equal(buffer.readUInt32BE(20), size);
    }
    const manifest = JSON.parse(fs.readFileSync(fileFor(BRAND_ASSETS.manifest), "utf8"));
    assert.equal(manifest.name, "Indian Car Care");
    assert.equal(manifest.short_name, "Indian Car Care");
    assert.deepEqual(manifest.icons.map(icon => icon.src), [BRAND_ASSETS.icon192, BRAND_ASSETS.icon512]);
  });
});
