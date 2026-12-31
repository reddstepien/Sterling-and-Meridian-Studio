// Sterling: hand and body recognition, off the screen's thread. Frames stay on this PC.
let hands,body,lastT=0;
onmessage=async({data:m})=>{
  if(m.type==="init"){
    try{const lib=await import(m.mp+"/vision_bundle.mjs");const files=await lib.FilesetResolver.forVisionTasks(m.mp+"/wasm",true);
      let delegate="GPU";
      // A module worker has to hand the engine's loader over itself, before each model is made.
      const factory=(await import(files.wasmLoaderPath)).default;
      const make=async(Kind,path,extra)=>{const o=d=>({baseOptions:{modelAssetPath:m.models+path,delegate:d},runningMode:"VIDEO",...extra});
        const build=d=>{self.ModuleFactory=factory;return Kind.createFromOptions(files,o(d))};
        try{return await build(delegate)}catch(e){delegate="CPU";return build("CPU")}};
      hands=await make(lib.HandLandmarker,m.hand.path,m.hand.options);body=await make(lib.PoseLandmarker,m.pose.path,m.pose.options);
      postMessage({type:"ready",delegate})}
    catch(e){postMessage({type:"failed",message:String(e&&e.message||e)})}
    return}
  if(m.type==="frame"){
    const start=performance.now(),t=Math.max(m.t,lastT+1);lastT=t;
    try{const r=hands.detectForVideo(m.bitmap,t),out={type:"result",t:m.t,captured:m.captured,width:m.bitmap.width,
        hands:r.landmarks.map((lm,i)=>({lm,label:r.handedness?.[i]?.[0]?.categoryName,score:r.handedness?.[i]?.[0]?.score??1}))};
      if(m.pose)out.pose=body.detectForVideo(m.bitmap,t).landmarks[0]||null;
      out.ms=performance.now()-start;postMessage(out)}
    catch(e){postMessage({type:"error",message:String(e&&e.message||e)})}
    finally{m.bitmap.close()}}};
