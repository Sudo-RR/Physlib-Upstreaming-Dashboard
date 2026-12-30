import Lean
open Lean

-- Read the actual elaborated environment, not the textual import graph.
def owner (e : Environment) (n : Name) : String :=
  match e.getModuleIdxFor? n with
  | some i => ((e.header.moduleNames[i.toNat]?).getD Name.anonymous).toString
  | none => ""

def alpha (s : String) : Bool := s == "PhyslibAlpha" || s.startsWith "PhyslibAlpha."
def core (s : String) : Bool := s == "Physlib" || s.startsWith "Physlib."

def edges (e : Environment) (ns : Array Name) : Json :=
  toJson <| ns.filterMap fun n =>
    let m := owner e n
    if alpha m || core m then some (Json.mkObj [("id", toJson n.toString), ("module", toJson m)]) else none

unsafe def main (args : List String) : IO UInt32 := do
  let [output] := args | throw (IO.userError "Expected output JSONL path")
  initSearchPath (← findSysroot)
  enableInitializersExecution
  let env ← importModules #[{module := `Physlib}, {module := `PhyslibAlpha}] {} (loadExts := true) (level := .private)
  let handle ← IO.FS.Handle.mk output .write
  let mut count := 0
  let rows := env.constants.fold (init := #[]) fun acc n ci =>
    if alpha (owner env n) then acc.push (n, ci) else acc
  for (n, ci) in rows do
    let m := owner env n
    if alpha m then
      let found := declRangeExt.find? (level := .exported) env n <|> declRangeExt.find? (level := .server) env n
      let value := ci.value? (allowOpaque := true)
      let proofRefs := value.map (·.getUsedConstants) |>.getD #[]
      let row := Json.mkObj [
        ("id", toJson n.toString), ("module", toJson m),
        ("line", toJson (found.map fun r => r.range.pos.line)),
        ("endLine", toJson (found.map fun r => r.range.endPos.line)),
        ("internal", toJson (n.isInternal || n.toString.startsWith "_private.")),
        ("valueAvailable", toJson value.isSome),
        ("type", edges env ci.type.getUsedConstants),
        ("hasSorry", toJson (proofRefs.contains `sorryAx || ci.type.getUsedConstants.contains `sorryAx)),
        ("value", edges env proofRefs)]
      handle.putStrLn row.compress
      count := count + 1
  handle.flush
  IO.println s!"Exported {count} Alpha constants"
  if count == 0 then throw (IO.userError "No Alpha constants")
  return 0
