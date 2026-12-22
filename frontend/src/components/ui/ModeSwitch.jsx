import { useMode } from "../../utils/appMode";
import { useAuth } from "../../context/AuthContext";

// Two-button switch: Clinic (short menu) or Hospital (everything).
export default function ModeSwitch() {
  const [mode, setMode] = useMode();
  const { user } = useAuth();
  if (user?.facility_type === "clinic") return null; // a clinic account is fixed to the short menu
  return (
    <div className="hx-mode" role="group" aria-label="Screen mode">
      {[["clinic", "Clinic"], ["hospital", "Hospital"]].map(([id, label]) => (
        <button key={id} type="button" className={mode === id ? "is-on" : ""} aria-pressed={mode === id}
          title={id === "clinic" ? "Simple menu for a clinic" : "Full hospital menu"} onClick={() => setMode(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}
