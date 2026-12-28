// Sample the track camera at rest, then in 2-degree increments around each model.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import motion from '../dist/kinematics.js';
const data=readFileSync('dist/gl/models/tracks/tracks-06-test.glb');
const doc=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)));
const priority={start:0,drs:1,corner:2};
const radius=Math.hypot(87.5,70,175), polar=Math.PI/2.5;
let frames=0,shown=0,total=0,worst=0,missed=0;
for(const id of doc.scenes[doc.scene].nodes){
  const model=doc.nodes[id];
  const group=model.children.map(i=>doc.nodes[i]).find(n=>n.extras?.group==='points');
  for(const screen of [320,390,430]){
    const width=screen*0.93,height=23*screen/36;
    const font=Math.max(8.5,screen*.0165);
    const labels=group.children.map(i=>{
      const {translation,extras}=doc.nodes[i];
      return {pos:translation,kind:extras.type,slot:-1};
    }).sort((a,b)=>priority[a.kind]-priority[b.kind]);
    for(let i=0;i<180;i++){
      const a=Math.atan(.5)+i*Math.PI/90;
      const s=Math.sin(a),c=Math.cos(a);
      for(const label of labels){
        const [x,,z]=label.pos;
        const depth=x*s+z*c;
        const d=radius-depth*Math.sin(polar)-.1*Math.cos(polar);
        const scale=width/(2*Math.tan(Math.PI/360)*d);
        label.x=(x*c-z*s)*scale;
        label.y=(depth*Math.cos(polar)-.1*Math.sin(polar))*scale;
      }
      const placed=motion.trackLabels(labels,width,height,font);
      frames++;
      total+=labels.length;
      shown+=placed.length;
      worst=Math.max(worst,labels.length-placed.length);
      for(const label of labels){
        if(label.kind!=='corner' && label.slot<0)missed++;
        if(label.slot<0)continue;
        assert(label.l>=-width/2 && label.r<=width/2);
        assert(label.t>=-height/2 && label.b<=height/2);
        for(const other of placed){
          if(label===other)continue;
          assert(label.r<=other.l || label.l>=other.r || label.t>=other.b || label.b<=other.t,model.name);
        }
      }
      const slots=labels.map(mark=>mark.slot);
      motion.trackLabels(labels,width,height,font);
      assert.deepEqual(labels.map(mark=>mark.slot),slots,'same camera must preserve the layout');
    }
  }
}
console.log({frames,total,shown,worst,missed});
assert.equal(missed,0,'keep start and DRS labels visible');
