import { Data } from "./model";
const brandNames =
  "Aster & Oak|Morrow Living|Fieldwork|Saffron Lane|Northloom|Cove Skin|Verdant|Kindred Tea|Terra Home|Salt Studio|Orchard Club|Copper Finch|Fable Goods|Linen House|Daily Bloom|Root Theory|Ember Care|Paper Fern|Soft Signal|Woven Earth|Moss Market|Luna Pantry|Palm Collective|Bright Grain|Indigo Works".split(
    "|",
  );
const names =
  "Anaya Rao|Kabir Mehta|Mira Shah|Dev Malhotra|Isha Kapoor|Rohan Sen|Tara Nair|Arjun Das|Nina Roy|Vihaan Joshi|Sana Patel|Aarav Jain|Kiara Menon|Om Verma|Zoya Ali|Neil Dutta|Asha Bose|Ved Sethi|Diya Sinha|Rehan Gill|Leela Paul|Jay Anand|Myra Bhat|Aryan Pal|Sara Ghosh|Ishan Gupta|Riya Batra|Karan Dev|Anvi Shetty|Yash Lal|Meera Vora|Vikram Pawar|Alia Suri|Nikhil Rana|Priya Dhar".split(
    "|",
  );
export function seed(month = "2026-06"): Data {
  const all = [0, 1, 2, 3, 4, 5, 6],
    work = [1, 2, 3, 4, 5, 6];
  const processes = [
    "Customer Support",
    "Abandoned Cart Conversions",
    "NDR",
    "Customer Retention",
    "Order Management",
    "Returns/Refunds",
  ].map((name, i) => ({ id: "p" + i, name, active: true }));
  const pods = ["Atlas", "Cedar", "Orbit", "Sierra", "Vega"].map((name, i) => ({
    id: "t" + i,
    name,
    lead: "e" + i,
    active: true,
  }));
  const brands = brandNames.map((name, i) => ({
    id: "b" + i,
    name,
    pod: "t" + (i % 5),
    weekdays: i % 5 === 4 ? [1, 2, 3, 4, 5] : i % 5 < 2 ? all : work,
    holidaysOff: i % 5 !== 0,
    active: true,
  }));
  const employees = names.map((name, i) => ({
    id: "e" + i,
    name,
    pod: "t" + (i < 20 ? i % 5 : Math.floor((i - 20) / 3)),
    skills: [] as string[],
    preferredOff: i % 7,
    weekdays: all,
    maxHours: 8,
    weeklyHours: 48,
    shiftStart: 8,
    shiftEnd: 20,
    active: true,
  }));
  const d: Data = {
    employees,
    pods,
    processes,
    brands,
    rules: [],
    assignments: [],
    holidays: [
      { id: "h1", name: "Company holiday", date: month + "-15", active: true },
    ],
    overrides: [],
    absences: [
      {
        id: "l1",
        employee: "e21",
        kind: "Leave",
        date: month + "-10",
        active: true,
      },
      {
        id: "l2",
        employee: "e19",
        kind: "Comp-off",
        date: month + "-12",
        active: true,
      },
    ],
  };
  brands.forEach((b, i) => {
    for (let k = 0; k < 2; k++) {
      const process = "p" + ((i + k) % 6);
      d.rules.push({
        id: "r" + i + "-" + k,
        brand: b.id,
        process,
        start: 9 + 4 * k,
        end: 12 + 4 * k,
        minimum: i >= 20 && !k ? 2 : 1,
        weekdays: all,
        date: "",
        active: true,
      });
      const primary =
        i < 20
          ? [i]
          : [20 + (i - 20) * 3, 21 + (i - 20) * 3, 22 + (i - 20) * 3];
      const backup = i < 20 ? 20 + (i % 5) * 3 + 2 : (i + 1) % 20;
      for (const n of new Set([
        ...primary,
        backup,
        i < 20 ? 20 + ((i + 2) % 5) * 3 + 1 : (i + 3) % 20,
      ])) {
        const e = employees[n];
        if (!e.skills.includes(process)) e.skills.push(process);
        d.assignments.push({
          id: "a" + d.assignments.length,
          employee: e.id,
          brand: b.id,
          process,
          primary: primary.includes(n),
          active: true,
          from: "2000-01-01",
          to: "2099-12-31",
        });
      }
    }
  });
  return d;
}
