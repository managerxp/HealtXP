import React, { useEffect } from "react";
import { Outlet, useLocation, useNavigate, Link } from "react-router-dom";
import { useWorkspacePage } from "../../context/WorkspacePages";
import "../patients.css";
import { usePatientForm } from "../../context/PatientFormContext";

const AddPatient = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { formData } = usePatientForm();

  // Redirect /add-patient -> /add-patient/basic
  useEffect(() => {
    if (location.pathname === "/add-patient") {
      navigate("/add-patient/basic", { replace: true });
    }
  }, [location.pathname, navigate]);

  const steps = [
    {
      id: "basic",
      label: "Basic Info",
      path: "/add-patient/basic",
    },
    {
      id: "contact",
      label: "Contact",
      path: "/add-patient/contact",
      disabled: formData?.is_main_profile === false,
      badge: formData?.is_main_profile === false ? "Inherited" : null,
    },
    {
      id: "address",
      label: "Address",
      path: "/add-patient/address",
      disabled: formData?.is_main_profile === false,
      badge: formData?.is_main_profile === false ? "Inherited" : null,
    },
    {
      id: "identification",
      label: "Identification",
      path: "/add-patient/identification",
    },
    {
      id: "medical",
      label: "Medical Info",
      path: "/add-patient/medical",
    },
  ];

  const currentStepIndex = steps.findIndex((step) =>
    location.pathname.startsWith(step.path)
  );

  const canViewDirectory = useWorkspacePage("/patients");
  return <section className="pt-workspace">
    <header className="pt-heading"><h1>Patient registration</h1>
      {canViewDirectory && <Link className="pt-secondary" to="/patients">Patient directory</Link>}
    </header>
    <div className="pt-panel">
      <nav className="pt-steps" aria-label="Registration steps">
        {steps.map((step, index) => <button key={step.id} type="button" disabled={step.disabled}
          aria-current={currentStepIndex === index ? "step" : undefined} onClick={() => navigate(step.path)}>
          <span>{index + 1}</span>{step.label}{step.disabled && <small>Inherited</small>}
        </button>)}
      </nav>
      <label className="pt-step-picker">Registration step
        <select value={steps[currentStepIndex]?.path || steps[0].path} onChange={e => navigate(e.target.value)}>
          {steps.map((step,index) => <option key={step.id} value={step.path} disabled={step.disabled}>
            {index+1} of {steps.length} - {step.label}{step.disabled ? " (inherited)" : ""}
          </option>)}
        </select>
      </label>
      <div className="pt-step-content"><Outlet/></div>
    </div>
  </section>;
};
export default AddPatient;
