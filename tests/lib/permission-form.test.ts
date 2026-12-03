import { describe, expect, it } from "vitest";
import {
  permissionFieldName,
  readPermissionGrid,
  readPermissionsForm,
  toPermissionsFormState,
  toggle,
} from "../../src/lib/permission-form";
import { emptyGrid, gridVersion } from "../../src/lib/permission-grid";
import type { PermissionFlags } from "../../src/config/permissions";

const NONE: PermissionFlags = { can_view: false, can_create: false, can_edit: false, can_delete: false };

/** A submitted access form with these boxes ticked, e.g. ["Patients.can_view"] */
function form(ticked: string[]): FormData {
  const data = new FormData();
  for (const name of ticked) data.set(name, "on");
  return data;
}

describe("toggle", () => {
  it("ticking create, edit or delete also ticks view", () => {
    for (const action of ["can_create", "can_edit", "can_delete"] as const) {
      expect(toggle(NONE, action, true)).toMatchObject({ [action]: true, can_view: true });
    }
  });

  it("unticking view clears the whole row", () => {
    const all = { can_view: true, can_create: true, can_edit: true, can_delete: true };
    expect(toggle(all, "can_view", false)).toEqual(NONE);
  });

  it("unticking edit keeps view and the other actions", () => {
    const flags = { can_view: true, can_create: true, can_edit: true, can_delete: false };
    expect(toggle(flags, "can_edit", false)).toEqual({ ...flags, can_edit: false });
  });

  it("ticking view alone ticks nothing else", () => {
    expect(toggle(NONE, "can_view", true)).toEqual({ ...NONE, can_view: true });
  });
});

describe("readPermissionsForm", () => {
  it("sends one row per module with something ticked, and none for empty modules", () => {
    const rows = readPermissionsForm(form([
      permissionFieldName("Patients", "can_view"),
      permissionFieldName("Patients", "can_edit"),
      permissionFieldName("Finances", "can_view"),
    ]));

    expect(rows).toEqual([
      { module_name: "Patients", can_view: true, can_create: false, can_edit: true, can_delete: false },
      { module_name: "Finances", can_view: true, can_create: false, can_edit: false, can_delete: false },
    ]);
  });

  it("sends no rows when nothing is ticked (all access removed)", () => {
    expect(readPermissionsForm(form([]))).toEqual([]);
  });

  it("ignores fields that are not grid boxes, like expected_version", () => {
    const data = form([permissionFieldName("Appointments", "can_view")]);
    data.set("expected_version", "1000.0000");
    expect(readPermissionsForm(data).map((r) => r.module_name)).toEqual(["Appointments"]);
  });
});

describe("gridVersion", () => {
  it("is the same for the same access and changes when any box changes", () => {
    const grid = readPermissionGrid(form([permissionFieldName("Patients", "can_view")]));
    const same = readPermissionGrid(form([permissionFieldName("Patients", "can_view")]));
    const other = readPermissionGrid(form([permissionFieldName("Patients", "can_view"), permissionFieldName("Patients", "can_edit")]));

    expect(gridVersion(grid)).toBe(gridVersion(same));
    expect(gridVersion(grid)).not.toBe(gridVersion(other));
    expect(gridVersion(emptyGrid())).not.toBe(gridVersion(grid));
  });
});

describe("toPermissionsFormState", () => {
  it("explains a 409 as someone else's change", async () => {
    const res = new Response(JSON.stringify({}), { status: 409 });
    expect((await toPermissionsFormState(res)).error).toMatch(/Someone else changed this access/);
  });

  it("reports a network failure", async () => {
    expect((await toPermissionsFormState(null)).error).toMatch(/Network error/);
  });
});
