import React from 'react'
import "../../motion/motion.css";

// Shaped like the page that is coming, so nothing jumps when it arrives.
function SpinnerComponent({ text }) {
    return (
        <div className="hx-skel" role="status" aria-label={text || "Loading"}>
            {[0, 1, 2, 3, 4, 5].map((i) => <i key={i} />)}
        </div>
    );
}

export default SpinnerComponent
