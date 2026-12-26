/**
 * Web playground entry point. The code editor, optimizer diff and run view arrive
 * in a later phase; for now this just confirms the toolchain is wired up.
 */
const app = document.getElementById("app");
if (app) {
  app.textContent = "quantum-vm: foundation ready.";
}
