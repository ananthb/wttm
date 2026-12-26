import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

// Bundle the JSON import the same way Pages does before loading the Function in Node.
const { outputFiles } = await build({
  entryPoints: ["functions/api/me.js"],
  bundle: true,
  format: "esm",
  write: false,
});
const { buildCatalog } = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64"));

const publicLink = { id: "site", title: "Site", url: "https://example.com" };
const privateLink = {
  id: "admin",
  title: "Admin",
  url: "https://example.com/admin",
  audience: ["editors"],
};
const group = { id: "pages", title: "Pages", apps: [publicLink, privateLink] };
const editor = "editor@example.com";

function categories(apps, email, audience = ["everyone"]) {
  const env = {
    WTTM_CATALOG: JSON.stringify({ categories: [{ id: "sites", apps, audience }] }),
    WTTM_ACCESS: JSON.stringify({ [editor]: ["everyone", "editors"] }),
  };
  return buildCatalog(env, email).categories;
}

test("a mixed group exposes only visible destinations and preserves order", () => {
  const cards = categories([publicLink, group])[0].apps;
  assert.deepEqual(cards, [publicLink, { ...publicLink, groupTitle: "Pages" }]);
  assert.deepEqual(categories([group], editor)[0].apps, [
    { ...group, description: "", url: publicLink.url },
  ]);
});

test("empty groups and their empty categories disappear", () => {
  assert.deepEqual(categories([{ ...group, apps: [privateLink] }]), []);
  assert.deepEqual(categories([{ ...group, apps: [] }], editor), []);
});

test("group visibility gates children and defaults to the category audience", () => {
  const restricted = { ...group, audience: ["editors"], apps: [{ ...publicLink, audience: ["everyone"] }] };
  assert.deepEqual(categories([restricted]), []);
  assert.deepEqual(categories([group], null, ["editors"]), []);
  assert.deepEqual(categories([group], editor, ["editors"])[0].apps[0].apps, group.apps);
});

test("an explicit group audience overrides the category default", () => {
  const shared = { ...group, audience: ["everyone"] };
  assert.deepEqual(categories([shared], null, ["editors"])[0].apps, [
    { ...publicLink, groupTitle: "Pages" },
  ]);
});

test("a member can see a shared group without receiving editor-only destinations", () => {
  const member = "member@example.com";
  const env = {
    WTTM_ACCESS: JSON.stringify({ [member]: ["everyone", "members"] }),
    WTTM_CATALOG: JSON.stringify({
      categories: [{
        id: "media",
        audience: ["members"],
        apps: [{
          ...group,
          apps: [privateLink, publicLink, { ...publicLink, id: "second" }],
        }],
      }],
    }),
  };
  const result = buildCatalog(env, member);
  const card = result.categories[0].apps[0];
  assert.equal(card.apps.length, 2);
  assert.equal(card.url, publicLink.url);
  assert.equal(card.description, "");
  assert.ok(!JSON.stringify(result).includes(privateLink.url));
  assert.deepEqual(buildCatalog(env, null).categories, []);
});
