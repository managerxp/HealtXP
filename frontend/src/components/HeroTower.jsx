// The home page's hospital: it wakes up floor by floor when the page opens.
import React, { useEffect, useState } from "react";
import Tower from "./Tower";
import "./HeroTower.css";

export default function HeroTower() {
  const [lit, setLit] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setLit((n) => (n >= 100 ? (clearInterval(id), n) : n + 4)), 110);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="tp-hero-tower">
      <Tower lit={lit} label="A hospital at dusk with its windows lighting up, reflected in water" />
    </div>
  );
}
