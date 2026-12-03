import { describe, expect, it } from "vitest";
import { clinicNavigationFor } from "../../src/config/navigation";
import { emptyGrid } from "../../src/lib/permission-grid";

const ids = (items: { id: string }[]) => items.map((i) => i.id);

describe("clinicNavigationFor", () => {
  it("shows only the modules the user can view", () => {
    const grid = emptyGrid();
    grid.Patients.can_view = true;

    const nav = clinicNavigationFor({ grid, showTeam: false });

    expect(ids(nav.mainNav)).toEqual(["dashboard", "patients"]);
    expect(ids(nav.bottomNav)).toEqual(["account"]);
  });

  it("adds Team before Account when allowed", () => {
    expect(ids(clinicNavigationFor({ grid: emptyGrid(), showTeam: true }).bottomNav)).toEqual(["team", "account"]);
  });

  it("shows only the items without a module when the access could not be loaded", () => {
    expect(ids(clinicNavigationFor({ grid: undefined, showTeam: false }).mainNav)).toEqual(["dashboard"]);
  });
});
