// Styling only. This module never loads the Maps SDK or invokes Directions.
export const mapStyle = [
  { elementType: "geometry", stylers: [{ color: "#141419" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#C9CAD4" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0B0B10" }] },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#353540" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#0B0B10" }],
  },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
];
export const markerClass = "map-marker";
export const routeClass = "map-route"; // SVG path in an authorized map overlay.
