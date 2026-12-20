// Local regression tests; no external network, credentials, or production writes.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { stripTypeScriptTypes } = require("node:module");

function moduleFor(file, globals, names) {
  const source = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  const js = stripTypeScriptTypes(source).replace(/^import .*;\s*$/gm, "").replace(/\bexport /g, "");
  return vm.runInNewContext(js + "\n({" + names.join(",") + "})", { URL, Response, Request, File, FormData, Set, process, console, Buffer, crypto: globalThis.crypto, ...globals });
}

const origin = "https://tvjifuzhakaymzottdyf.supabase.co/storage/v1/object/public/";
const inventory = moduleFor("lib/legacyMediaInventory.ts", {}, ["collectLegacySources", "legacyKey", "mediaLength", "inventoryLegacyInvitations"]);
const quota = moduleFor("lib/r2UploadQuota.ts", {}, ["checkProjectedUsage"]);

test("legacy URLs: nested values, same project, no query, stable key", () => {
  const valid = origin + "invitation-assets/foto%20lama.jpg";
  const result = inventory.collectLegacySources([valid+"?v=2", { nested: [valid, "https://evil.example/"+valid, "https://other.supabase.co/storage/v1/object/public/a/b"] }]);
  assert.deepEqual([...result], [valid]);
  assert.equal(inventory.legacyKey(valid), "legacy/invitation-assets/foto lama.jpg");
});
test("inventory paginates all invitation rows including inactive", async () => {
  const calls = [];
  const db = { from: () => ({ select: () => ({ order: () => ({ range: async (start, end) => {
    calls.push([start, end]); return { data: start === 0 ? Array.from({ length: 200 }, () => ({})) : [{ is_active: false, gallery_photos: [origin+"bucket/old.jpg"] }], error: null };
  } }) }) }) };
  assert.deepEqual(Array.from(await inventory.inventoryLegacyInvitations(db)), [origin+"bucket/old.jpg"]);
  assert.deepEqual(calls, [[0,199],[200,399]]);
});
test("missing or non-successful source length is not verified", () => {
  assert.equal(inventory.mediaLength(new Response(null, { headers: {"content-length":"5"} })), 5);
  assert.equal(inventory.mediaLength(new Response(null)), null);
  assert.equal(inventory.mediaLength(new Response(null,{status:404,headers:{"content-length":"5"}})), null);
});
test("quota exact boundary, overflow and invalid measurement", () => {
  assert.equal(quota.checkProjectedUsage(90,10,100), true);
  assert.equal(quota.checkProjectedUsage(90,11,100), false);
  assert.throws(() => quota.checkProjectedUsage(NaN,1,100));
  assert.throws(() => quota.checkProjectedUsage(0,1.5,100));
});
function mediaRoute(role, allowed = true, originAllowed = true) {
  const calls = [];
  const route = moduleFor("app/api/media/presign/route.ts", {
    NextResponse: { json: (body, init = {}) => Response.json(body, init) },
    isSameOriginRequest: () => originAllowed,
    createClient: async () => ({ auth: { getUser: async () => ({data:{user: role ? {id:"test-user"} : null}}) }, from: () => ({select: () => ({eq: () => ({maybeSingle: async () => ({data:{role}})})})}) }),
    checkR2UploadQuota: async () => { if (allowed === null) throw Error("unavailable"); return allowed; },
    createR2PresignedPutUrl: (...args) => {calls.push(args); return {uploadUrl:"mock",publicUrl:"mock"};},
    putR2Object: async () => { calls.push("put"); return "mock"; }
  }, ["POST","PUT"]);
  const post = (size=1024) => route.POST(new Request("https://example.test/api/media/presign",{method:"POST",body:JSON.stringify({contentType:"image/webp",fileSize:size,fileName:"test.webp"})}));
  const put = () => { const form = new FormData(); form.set("file",new File(["test"],"test.webp",{type:"image/webp"})); return route.PUT(new Request("https://example.test/api/media/presign",{method:"PUT",body:form})); };
  return {post,put,calls};
}
for (const role of ["owner","reseller","client"]) test(role + " retains direct and fallback upload", async () => {
  const r = mediaRoute(role); assert.equal((await r.post()).status,200); assert.equal(r.calls[0][3],1024); assert.equal((await r.put()).status,200); assert.equal(r.calls[1],"put");
});
test("both upload routes block over quota and missing measurement", async () => {
  for (const [allowed,status] of [[false,507],[null,503]]) {
    const r = mediaRoute("owner",allowed);
    assert.equal((await r.post()).status,status); assert.equal((await r.put()).status,status); assert.equal(r.calls.length,0);
  }
});
test("unauthorized, cross-origin and invalid sizes are rejected", async () => {
  assert.equal((await mediaRoute(null).post()).status,401);
  assert.equal((await mediaRoute("other").post()).status,401);
  assert.equal((await mediaRoute("owner",true,false).post()).status,403);
  assert.equal((await mediaRoute("owner").post(1.5)).status,400);
  assert.equal((await mediaRoute("owner").post(9*1024*1024)).status,413);
});

test("image compression chooses smaller valid WebP; original GIF is preserved", async () => {
  let count = 0;
  const canvas = {getContext: () => ({drawImage:()=>{}}), toBlob: cb => {count++; cb(new Blob([new Uint8Array(count === 1 ? 2*1024*1024 : 1024)],{type:"image/webp"}));}};
  const { optimizeImage } = moduleFor("lib/uploadMedia.ts", {
    Blob, URL: {createObjectURL:()=>"blob:test",revokeObjectURL:()=>{}},
    Image: class { naturalWidth=3000; naturalHeight=2000; set src(v){this.onload();} },
    document: {createElement:()=>canvas}
  }, ["optimizeImage"]);
  const file = new File([new Uint8Array(9*1024*1024)],"photo.jpg",{type:"image/jpeg"});
  const result = await optimizeImage(file);
  assert.equal(result.type,"image/webp"); assert.equal(result.size,1024); assert.equal(canvas.width,1920); assert.equal(count,2);
  const gif = new File(["test"],"photo.gif",{type:"image/gif"});
  assert.equal(await optimizeImage(gif),gif);
});
