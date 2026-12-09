// Original squared numerals drawn from the supplied style reference.
// Solid shapes are shared by previews, normal mode and the AOD outlines.
const paths=[
 'M25 9 H65 Q81 9 81 26 V118 Q81 135 65 135 H25 Q9 135 9 118 V26 Q9 9 25 9 Z',
 null,
 'M0 9 H62 Q81 9 81 28 V37 Q81 49 66 54 L25 67 Q9 73 9 90 V135 H90',
 'M0 9 H62 Q81 9 81 27 V47 Q81 66 61 69 Q81 72 81 91 V117 Q81 135 62 135 H0 M31 70 H62',
 'M9 0 V78 H90 M72 0 V144',
 'M90 9 H9 V71 H62 Q81 71 81 90 V116 Q81 135 62 135 H0',
 'M87 9 H28 Q9 9 9 29 V116 Q9 135 28 135 H62 Q81 135 81 116 V89 Q81 70 62 70 H9',
 'M0 9 H81 V28 L32 144',
 'M28 9 H62 Q81 9 81 27 V47 Q81 70 62 70 H28 Q9 70 9 47 V27 Q9 9 28 9 Z M28 70 H62 Q81 70 81 91 V116 Q81 135 62 135 H28 Q9 135 9 116 V91 Q9 70 28 70 Z',
 'M81 74 H28 Q9 74 9 55 V28 Q9 9 28 9 H62 Q81 9 81 28 V115 Q81 135 62 135 H3'
];
const traced=digit=>digit===2||digit===4?require('./fenix-reference-traces.json')[digit].path:null;
const reference=digit=>traced(digit)?`<path d="${traced(digit)}" fill="white"/>`:digit===1?'<path d="M7 12 L20 0 H53 V126 H90 V144 H0 V126 H35 V20 H7 Z" fill="white"/>':`<path d="${paths[digit]}" fill="none" stroke="white" stroke-width="18" stroke-linejoin="miter"/>`;
const weighted=digit=>{
 const contour=require('./fenix-outer-contours.json')[digit];
 const body=traced(digit)?`<path d="${traced(digit)}" fill="white" stroke="white" stroke-width="${digit===4?1:0}" stroke-linejoin="miter"/>`:digit===1?'<path d="M7 12 L20 0 H53 V123 H90 V144 H0 V123 H32 V23 H7 Z" fill="white"/>':`<path d="${paths[digit]}" fill="none" stroke="white" stroke-width="21" stroke-linejoin="miter"/>`;
 // Retain the original exterior footprint: extra ink may narrow counters and
 // inner channels, but cannot expand beyond the original outer contour.
 return `<defs><clipPath id="fenix-weight-${digit}"><polygon points="${contour}"/></clipPath></defs><g clip-path="url(#fenix-weight-${digit})">${body}</g>`;
};
const metrics={width:76,height:118,rowYs:[109,235],viewBox:[-90/74,-144/116,90+180/74,144+288/116],scale:.99,growth:1};
const adjusted=digit=>{
 const rx=90/74,ry=144/116,id=`fenix-adjust-${digit}`;
 return `<defs><filter id="${id}" filterUnits="userSpaceOnUse" x="-3" y="-3" width="96" height="150"><feMorphology in="SourceAlpha" operator="dilate" radius="${rx} ${ry}" result="bold"/><feFlood flood-color="white"/><feComposite in2="bold" operator="in"/></filter></defs><g transform="translate(45 72) scale(.99) translate(-45 -72)"><g filter="url(#${id})">${weighted(digit)}</g></g>`;
};
module.exports=adjusted;
module.exports.reference=reference;
module.exports.weighted=weighted;
module.exports.metrics=metrics;
