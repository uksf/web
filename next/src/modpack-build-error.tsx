export function ModpackBuildError() {
    return <div className="ferr2"><i className="mi">error</i><div><b>Build UKSF failed</b><pre>{`error[CE7]: missing semicolon
   ┌─ addons/uksf_ui/config.cpp:212:22
211 │     class RscHudUnits {
212 │         text = "HUD"
    │                     ^ add ; after this value
error: 1 PBO failed: uksf_ui.pbo`}</pre><a href="/modpack/dev-builds/961/log">Open the log at line 27</a></div></div>;
}
