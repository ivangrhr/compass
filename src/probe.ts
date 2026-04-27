import type { Database, Company, Profile } from "@/types/database"
type CompRow = Database["public"]["Tables"]["companies"]["Row"]
type CompIns = Database["public"]["Tables"]["companies"]["Insert"]
type CompUpd = Database["public"]["Tables"]["companies"]["Update"]

type R1 = CompRow extends Record<string, unknown> ? "ok" : "FAIL"
type R2 = CompIns extends Record<string, unknown> ? "ok" : "FAIL"
type R3 = CompUpd extends Record<string, unknown> ? "ok" : "FAIL"
type R4 = Company extends Record<string, unknown> ? "ok" : "FAIL"
type R5 = Profile extends Record<string, unknown> ? "ok" : "FAIL"

const r1: R1 = "ok"
const r2: R2 = "ok"
const r3: R3 = "ok"
const r4: R4 = "ok"
const r5: R5 = "ok"
export {r1,r2,r3,r4,r5}
