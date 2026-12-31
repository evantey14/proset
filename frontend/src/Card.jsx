import React from "react";

import { colors } from "./constants";
import { intToBinaryArray } from "./helpers";

function Card(props) {
  return (
    <div
      className={`card ${props.selected ? "selected" : ""}`}
      style={{ gridArea: props.position }}
      onPointerDown={(e) => {
        // Toggle on finger-down, not click: each finger gets its own pointerdown,
        // so two fingers on two cards select both.
        if (e.button === 0) props.handleClick();
      }}
    >
      <Dots value={props.value} />
    </div>
  );
}

export function Dots({ value }) {
  return intToBinaryArray(value, 6).map(
    (present, index) => present && <Dot key={index} color={colors[index]} />,
  );
}

function Dot(props) {
  return <div className={`dot ${props.color}`}></div>;
}

export default Card;
