import { simulatePhotovoltaic, simulateWindTurbine, simulateSolarThermalCollector, simulateHybridSystem } from "./models.js";

const root = document.querySelector("[data-renewable-experiment]");
if (!root) throw new Error("Renewable energy experiment root is missing.");

const experiments = {
  "solar-photovoltaic-cell": {
    code:"RESL-001", title:"Solar Photovoltaic Cell Characteristics", level:"Undergraduate · Postgraduate",
    description:"Investigate how irradiance and cell temperature shape a photovoltaic module's current–voltage and power–voltage characteristics. Locate the maximum-power point and calculate fill factor and conversion efficiency.",
    theory:"A photovoltaic cell converts incident radiant energy into electrical energy through the photovoltaic effect. The single-diode equivalent circuit represents the photocurrent source, diode recombination current, series resistance and shunt leakage resistance.",
    equation:"I = Iph − I₀[exp((V + I Rs)/(n Ns VT)) − 1] − (V + I Rs)/Rsh",
    note:"The displayed module parameters are illustrative reference values, not a commercial product datasheet. The single-diode model omits spectral mismatch, bypass-diode operation, cell-to-cell mismatch and dynamic effects.",
    controls:[
      ["irradiance","Plane-of-array irradiance",200,1100,50,1000,"W/m²"],
      ["cellTemperatureC","Cell temperature",-5,75,1,25,"°C"],
      ["areaM2","Active module area",0.03,0.2,0.01,0.09,"m²"]
    ],
    run:p=>simulatePhotovoltaic({irradiance:p.irradiance,cellTemperatureC:p.cellTemperatureC,areaM2:p.areaM2}),
    observationSummary:r=>({Isc_A:r.isc,Voc_V:r.voc,Pmax_W:r.pmax,Vmp_V:r.vmp,Imp_A:r.imp,Fill_factor_percent:r.fillFactor*100,Efficiency_percent:r.efficiency}),
    metrics:r=>[["Short-circuit current",r.isc,"A"],["Open-circuit voltage",r.voc,"V"],["Maximum power",r.pmax,"W"],["Fill factor",r.fillFactor*100,"%"],["Conversion efficiency",r.efficiency,"%"]],
    charts:r=>[
      {title:"I–V characteristic",xLabel:"Voltage (V)",yLabel:"Current (A)",xValues:r.curve.map(p=>p.voltage),series:[{name:"Current",color:"#078b98",values:r.curve.map(p=>p.current)}]},
      {title:"P–V characteristic",xLabel:"Voltage (V)",yLabel:"Power (W)",xValues:r.curve.map(p=>p.voltage),series:[{name:"Power",color:"#e99a19",values:r.curve.map(p=>p.power)}]}
    ],
    quiz:[
      ["What does short-circuit current represent?",["Current when terminal voltage is zero","Voltage when current is zero","Power at the maximum-power point"],0,"At short circuit, terminal voltage is zero and the current is Isc."],
      ["What happens to PV short-circuit current when irradiance increases?",["It generally increases","It becomes independent of irradiance","It always becomes zero"],0,"Photocurrent is approximately proportional to irradiance."],
      ["Which point gives the greatest electrical output power?",["Open-circuit point","Maximum-power point","Short-circuit point"],1,"Maximum power occurs at the point where the product V × I is greatest."],
      ["Fill factor is defined as:",["Voc × Isc / Pmax","Pmax / (Voc × Isc)","Isc / Voc"],1,"Fill factor compares the maximum-power rectangle with Voc × Isc."],
      ["What is the usual effect of higher cell temperature on Voc?",["Voc generally decreases","Voc always doubles","Voc is unchanged"],0,"The diode saturation current rises with temperature, generally reducing open-circuit voltage."]
    ]
  },
  "wind-energy-conversion": {
    code:"RESL-002", title:"Wind Energy Conversion", level:"Undergraduate · Postgraduate",
    description:"Explore how wind speed, rotor size and tip-speed ratio determine the aerodynamic power available to a turbine and the electrical output after conversion losses.",
    theory:"A wind turbine extracts part of the kinetic energy flux through its rotor-swept area. The power coefficient Cp describes the fraction captured aerodynamically and cannot exceed the Betz limit. Drivetrain and generator efficiencies further reduce electrical output.",
    equation:"Pwind = ½ ρ A v³   ·   λ = ωR/v   ·   Pe = Cp Pwind ηdrive ηgen",
    note:"The Cp curve and operating limits are illustrative teaching models, not a certified power curve for a particular turbine. The Betz limit is enforced; cut-in, rated and cut-out controls are simplified.",
    controls:[
      ["windSpeedMps","Wind speed",0,25,0.5,8,"m/s"],
      ["rotorRadiusM","Rotor radius",0.5,5,0.1,2,"m"],
      ["tipSpeedRatio","Tip-speed ratio",1,14,0.5,7.5,"—"],
      ["pitchDeg","Blade pitch angle",0,30,1,0,"°"]
    ],
    run:p=>simulateWindTurbine(p),
    observationSummary:r=>({Wind_available_W:r.availablePowerW,Aerodynamic_power_W:r.aerodynamicPowerW,Electrical_power_W:r.electricalPowerW,Power_coefficient:r.powerCoefficient,Tip_speed_ratio:r.tipSpeedRatio,Swept_area_m2:r.sweptAreaM2}),
    metrics:r=>[["Available wind power",r.availablePowerW,"W"],["Electrical output",r.electricalPowerW,"W"],["Power coefficient",r.powerCoefficient,"—"],["Tip-speed ratio",r.tipSpeedRatio,"—"],["Swept area",r.sweptAreaM2,"m²"]],
    charts:r=>{
      // Plot the current experimental settings, not a separate hard-coded reference turbine.
      const speedValues=Array.from({length:51},(_,i)=>i*0.5);
      const power=speedValues.map(v=>simulateWindTurbine({windSpeedMps:v,rotorRadiusM:params.rotorRadiusM,tipSpeedRatio:params.tipSpeedRatio,pitchDeg:params.pitchDeg}).electricalPowerW);
      const lambdaValues=Array.from({length:27},(_,i)=>1+i*0.5);
      const cp=lambdaValues.map(lambda=>simulateWindTurbine({windSpeedMps:params.windSpeedMps,rotorRadiusM:params.rotorRadiusM,tipSpeedRatio:lambda,pitchDeg:params.pitchDeg}).powerCoefficient);
      return [
        {title:"Electrical output versus wind speed",xLabel:"Wind speed (m/s)",yLabel:"Power (W)",xValues:speedValues,yMax:5400,series:[{name:"Electrical output",color:"#078b98",values:power}]},
        {title:"Power coefficient versus tip-speed ratio",xLabel:"Tip-speed ratio",yLabel:"Cp",xValues:lambdaValues,yMax:0.62,series:[{name:"Power coefficient",color:"#e99a19",values:cp}]}
      ];
    },
    quiz:[
      ["Wind power available is proportional to:",["Wind speed","Square of wind speed","Cube of wind speed"],2,"The kinetic energy flux gives Pwind = ½ρAv³."],
      ["Rotor swept area for a horizontal-axis turbine is:",["πR²","2πR","πR"],0,"The rotor sweeps a circular area of radius R."],
      ["The Betz limit is approximately:",["16/27","1/2","1"],0,"An ideal actuator disk cannot extract more than 16/27 of the incident wind power."],
      ["Tip-speed ratio compares:",["Blade-tip speed with wind speed","Wind density with rotor area","Electrical power with heat loss"],0,"Lambda is omega R divided by wind speed."],
      ["Electrical output is lower than aerodynamic power mainly because of:",["Conversion losses","The rotor area being circular","Wind having no kinetic energy"],0,"Mechanical and generator efficiencies account for drivetrain and electrical conversion losses."]
    ]
  },
  "solar-thermal-collector": {
    code:"RESL-003", title:"Solar Thermal Energy Collector", level:"Undergraduate · Postgraduate",
    description:"Model a steady-state solar thermal collector. Investigate useful heat gain, outlet-fluid temperature and thermal efficiency as irradiance, inlet temperature, flow rate and collector parameters change.",
    theory:"A solar thermal collector absorbs incident solar radiation and transfers part of the absorbed energy to a circulating fluid. Optical absorption contributes useful gain, while heat losses to the surroundings reduce the energy delivered to the fluid.",
    equation:"Qu = Ac FR [G(τα) − UL(Tin − Ta)]   ·   Tout = Tin + Qu/(ṁ cp)",
    note:"This is a steady-state Hottel–Whillier teaching model. Fluid properties are treated as constant; thermal storage, transient weather, piping losses and detailed collector geometry are not modelled. Zero flow produces no useful fluid heat transfer.",
    controls:[
      ["irradiance","Solar irradiance",0,1100,50,800,"W/m²"],
      ["collectorAreaM2","Collector aperture area",0.5,6,0.1,2,"m²"],
      ["inletTemperatureC","Inlet fluid temperature",10,80,1,30,"°C"],
      ["ambientTemperatureC","Ambient temperature",0,45,1,25,"°C"],
      ["massFlowKgS","Fluid mass-flow rate",0,0.08,0.002,0.02,"kg/s"]
    ],
    run:p=>simulateSolarThermalCollector(p),
    observationSummary:r=>({Useful_heat_W:r.usefulHeatW,Outlet_temperature_C:r.outletTemperatureC,Thermal_efficiency_percent:r.efficiency,Thermal_loss_W:r.thermalLossW}),
    metrics:r=>[["Useful heat gain",r.usefulHeatW,"W"],["Outlet temperature",r.outletTemperatureC,"°C"],["Thermal efficiency",r.efficiency,"%"],["Estimated thermal loss",r.thermalLossW,"W"]],
    charts:r=>{
      const irradiance=Array.from({length:12},(_,i)=>i*100);
      const gain=irradiance.map(g=>simulateSolarThermalCollector({irradiance:g,massFlowKgS:0.02}).usefulHeatW);
      const flows=Array.from({length:17},(_,i)=>i*0.005);
      const outlet=flows.map(m=>simulateSolarThermalCollector({irradiance:800,massFlowKgS:m}).outletTemperatureC);
      return [
        {title:"Useful heat gain versus irradiance",xLabel:"Irradiance (W/m²)",yLabel:"Useful heat (W)",xValues:irradiance,series:[{name:"Useful heat",color:"#078b98",values:gain}]},
        {title:"Outlet temperature versus flow rate",xLabel:"Mass flow (kg/s)",yLabel:"Outlet temperature (°C)",xValues:flows,series:[{name:"Outlet temperature",color:"#e99a19",values:outlet}]}
      ];
    },
    quiz:[
      ["Useful heat gain is the rate of:",["Energy transferred to the working fluid","Solar radiation reflected away","Electrical energy generated"],0,"Useful gain is the thermal power delivered to the fluid."],
      ["The optical product (τα) represents:",["Transmittance multiplied by absorptance","Temperature multiplied by area","Turbine power coefficient"],0,"It combines glazing transmittance and absorber absorptance."],
      ["If irradiance is zero, this model predicts:",["Zero solar useful gain","Maximum collector efficiency","Infinite outlet temperature"],0,"No incident solar energy is available to drive useful gain."],
      ["At fixed useful heat gain, increasing mass flow generally:",["Reduces fluid temperature rise","Increases fluid temperature rise without limit","Has no effect on temperature rise"],0,"The same heat transfer is distributed across more mass per unit time."],
      ["Which condition increases collector heat loss in this model?",["Inlet fluid much hotter than ambient","Lower inlet temperature than ambient","Zero collector area"],0,"The loss term grows with the temperature difference Tin − Ta."]
    ]
  },
  "hybrid-renewable-energy": {
    code:"RESL-004", title:"Hybrid Renewable Energy System", level:"Undergraduate · Postgraduate",
    description:"Investigate an educational 24-hour solar–wind microgrid model. Compare renewable generation with demand, observe battery state of charge and quantify curtailed and unserved energy.",
    theory:"Hybrid systems combine complementary renewable sources and storage to improve the match between generation and demand. A simple dispatch controller supplies load from renewable generation first, stores surplus energy when possible and uses stored energy during deficits.",
    equation:"Pgen = PPV + Pwind   ·   SOC(t+1) = SOC(t) + ηc Pc Δt/E − Pd Δt/(ηd E)",
    note:"The simulation uses deterministic hourly profiles and a simplified one-hour energy dispatch. It is not a grid-connected power-flow solver or a certified microgrid controller. Battery degradation, grid import, backup generation and sub-hourly dynamics are excluded.",
    controls:[
      ["batteryCapacityKWh","Battery usable capacity",1,15,0.5,5,"kWh"],
      ["initialSoc","Initial battery state of charge",10,90,5,50,"%"],
      ["pvAreaM2","PV array active area",2,20,1,8,"m²"],
      ["rotorRadiusM","Wind rotor radius",0.5,4,0.1,1.8,"m"],
      ["maxChargeKW","Maximum battery charge power",0.5,5,0.25,2,"kW"]
    ],
    run:p=>simulateHybridSystem({...p,initialSoc:p.initialSoc/100}),
    observationSummary:r=>({PV_energy_kWh:r.totalPvKWh,Wind_energy_kWh:r.totalWindKWh,Renewable_energy_kWh:r.totalRenewableKWh,Load_energy_kWh:r.totalLoadKWh,Curtailed_energy_kWh:r.curtailedKWh,Unserved_energy_kWh:r.unservedKWh,Renewable_served_percent:r.renewableServedFraction*100,Final_SOC_percent:r.finalSocPercent}),
    metrics:r=>[["PV energy",r.totalPvKWh,"kWh"],["Wind energy",r.totalWindKWh,"kWh"],["Load energy",r.totalLoadKWh,"kWh"],["Renewable served",r.renewableServedFraction*100,"%"],["Unserved energy",r.unservedKWh,"kWh"],["Final battery SOC",r.finalSocPercent,"%"]],
    charts:r=>[
      {title:"Hourly generation and load",xLabel:"Hour of day",yLabel:"Power (kW)",xValues:r.rows.map(x=>x.hour),series:[{name:"Renewable generation",color:"#078b98",values:r.rows.map(x=>x.generationKW)},{name:"Load",color:"#e99a19",values:r.rows.map(x=>x.loadKW)}]},
      {title:"Battery state of charge",xLabel:"Hour of day",yLabel:"SOC (%)",xValues:r.rows.map(x=>x.hour),series:[{name:"Battery SOC",color:"#078b98",values:r.rows.map(x=>x.stateOfCharge)}]}
    ],
    quiz:[
      ["What is the main purpose of combining solar and wind generation?",["To diversify renewable supply","To eliminate all energy losses","To make demand constant"],0,"Complementary sources can improve the temporal match between generation and demand."],
      ["When renewable generation exceeds load, the model first:",["Charges the battery within limits","Discharges the battery","Creates unserved energy"],0,"Surplus energy is directed to charging before any remainder is curtailed."],
      ["State of charge (SOC) describes:",["Stored battery energy relative to capacity","Wind speed at the rotor","Solar cell temperature"],0,"SOC is the stored energy expressed as a fraction or percentage of usable capacity."],
      ["Curtailed energy is:",["Surplus generation that cannot be used or stored","Energy supplied by the battery","Energy demanded but not served"],0,"Curtailed energy is renewable surplus remaining after load and available charging capacity are satisfied."],
      ["Unserved energy occurs when:",["Load exceeds generation plus available battery discharge","The battery is fully charged during surplus","Solar irradiance is high"],0,"It is the residual demand after renewable generation and permitted battery discharge."]
    ]
  }
};

const id=root.dataset.renewableExperiment;
const config=experiments[id];
if(!config) throw new Error("Unknown renewable energy experiment: "+id);
const params=Object.fromEntries(config.controls.map(([key,,,,,value])=>[key,value]));
let result, observations=[];

root.innerHTML=`
<div class="re-page">
  <header class="re-hero">
    <div class="re-kicker">PSC VIRTUAL LABORATORY · RENEWABLE ENERGY SYSTEMS</div>
    <h1>${config.title}</h1>
    <p>${config.description}</p>
    <div class="re-meta"><span class="re-pill">${config.code}</span><span class="re-pill">${config.level}</span><span class="re-pill">Interactive scientific simulation</span></div>
  </header>
  <div class="re-layout">
    <section class="re-panel" aria-labelledby="controlsTitle">
      <h2 id="controlsTitle">Experimental controls</h2>
      <p class="re-muted">Adjust the operating conditions. Results and scientific plots update immediately.</p>
      <div id="controls"></div>
      <div class="re-actions"><button class="re-button" id="runSimulation" type="button">Run simulation</button><button class="re-button secondary" id="resetParameters" type="button">Reset parameters</button></div>
      <p class="re-note">All values are model inputs. No physical instrument or live sensor is connected.</p>
    </section>
    <section class="re-panel" aria-labelledby="resultsTitle">
      <h2 id="resultsTitle">Simulation results</h2>
      <p class="re-muted" id="status" aria-live="polite">Model ready.</p>
      <div class="re-metrics" id="metrics"></div>
      <div id="charts"></div>
    </section>
  </div>
  <section class="re-panel re-section">
    <h2>Scientific background</h2><p class="re-muted">${config.theory}</p>
    <div class="re-equation">${config.equation}</div>
    <p class="re-note">${config.note}</p>
  </section>
  <section class="re-panel re-section">
    <h2>Virtual apparatus and experimental procedure</h2>
    <p class="re-muted"><strong>Virtual apparatus:</strong> A browser-based scientific model, calibrated parameter controls, numerical readouts, interactive plots and a digital observation record. The simulation does not connect to physical sensors.</p>
    <ol class="re-muted" style="padding-left:20px;line-height:1.9">
      <li>Read the scientific background, equation and stated model limitations.</li>
      <li>Note the default operating conditions and initial simulation results.</li>
      <li>Change one independent variable while keeping the other inputs fixed.</li>
      <li>Run the simulation and compare the numerical outputs and graph shapes.</li>
      <li>Repeat for additional parameter values, then record selected observations.</li>
      <li>Export the observation table as CSV for further analysis.</li>
    </ol>
  </section>
  <section class="re-panel re-section">
    <h2>Observation table</h2><p class="re-muted">Record the current simulation state to build a reproducible observation set.</p>
    <div class="re-actions"><button class="re-button" id="recordObservation" type="button">Record observation</button><button class="re-button secondary" id="exportCsv" type="button" disabled>Export CSV</button><button class="re-button secondary" id="clearObservations" type="button" disabled>Clear observations</button></div>
    <div class="re-table-wrap"><table class="re-table"><thead id="tableHead"></thead><tbody id="tableBody"><tr><td class="re-empty">No observations recorded yet.</td></tr></tbody></table></div>
  </section>
  <section class="re-panel re-section">
    <h2>Knowledge check</h2><p class="re-muted">Test your understanding of the physical principles and model assumptions.</p>
    <form id="quizForm" class="re-quiz"></form>
    <div class="re-actions"><button class="re-button" type="submit" form="quizForm">Check answers</button></div>
    <p class="re-feedback" id="quizFeedback" aria-live="polite"></p>
  </section>
  <footer class="re-footer"><span>PSC Virtual Laboratory · Physical Sciences Consultorium</span><span><a href="../../index.html#laboratories">All laboratories</a> · <a href="../../index.html#experiments">All experiments</a></span></footer>
</div>`;

const controls=document.getElementById("controls");
config.controls.forEach(([key,label,min,max,step,value,unit])=>{
  const wrapper=document.createElement("div");wrapper.className="re-control";
  wrapper.innerHTML=`<label for="control-${key}"><span>${label}</span><output id="value-${key}" for="control-${key}">${value} ${unit}</output></label><input id="control-${key}" name="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"></input>`;
  controls.append(wrapper);
  wrapper.querySelector("input").addEventListener("input",event=>{
    params[key]=Number(event.target.value);
    document.getElementById("value-"+key).textContent=Number(event.target.value)+" "+unit;
    update();
  });
});

function fmt(value,digits=3){return Number.isFinite(value)?Number(value).toFixed(digits):"—";}
function drawChart(canvas,chart){
  const rect=canvas.getBoundingClientRect(),width=Math.max(280,rect.width),height=240,dpr=window.devicePixelRatio||1;
  canvas.width=width*dpr;canvas.height=height*dpr;
  const ctx=canvas.getContext("2d");ctx.scale(dpr,dpr);ctx.clearRect(0,0,width,height);
  const left=48,right=14,top=18,bottom=42,plotW=width-left-right,plotH=height-top-bottom;
  const all=chart.series.flatMap(s=>s.values).filter(Number.isFinite);
  const max=chart.yMax??Math.max(1,...all)*1.08,min=Math.min(0,...all);
  const xValues=chart.xValues??chart.series[0].values.map((_,i)=>i);
  const xMin=Math.min(...xValues),xMax=Math.max(...xValues);
  ctx.font="10px Inter, Arial";ctx.fillStyle="#63788a";ctx.strokeStyle="#e5edf2";ctx.lineWidth=1;
  for(let i=0;i<=4;i++){const y=top+plotH*i/4;ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(width-right,y);ctx.stroke();ctx.fillText(fmt(max-(max-min)*i/4,1),5,y+3);}
  ctx.strokeStyle="#8ca0ae";ctx.beginPath();ctx.moveTo(left,top);ctx.lineTo(left,top+plotH);ctx.lineTo(width-right,top+plotH);ctx.stroke();
  chart.series.forEach(series=>{
    ctx.strokeStyle=series.color;ctx.lineWidth=2.2;ctx.beginPath();
    series.values.forEach((value,index)=>{const x=left+plotW*((xValues[index]-xMin)/(xMax-xMin||1));const y=top+plotH-(value-min)/(max-min||1)*plotH;if(index===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});
    ctx.stroke();
  });
  ctx.fillStyle="#63788a";ctx.textAlign="center";ctx.font="9px Inter, Arial";
  for(let i=0;i<=4;i++){const value=xMin+(xMax-xMin)*i/4;ctx.fillText(fmt(value,xMax-xMin<10?1:0),left+plotW*i/4,height-25);}
  ctx.font="10px Inter, Arial";ctx.fillText(chart.xLabel,left+plotW/2,height-8);
  ctx.save();ctx.translate(12,top+plotH/2);ctx.rotate(-Math.PI/2);ctx.fillText(chart.yLabel,0,0);ctx.restore();
  let legendX=left;chart.series.forEach(series=>{ctx.fillStyle=series.color;ctx.fillRect(legendX,4,9,9);ctx.fillStyle="#52697a";ctx.textAlign="left";ctx.fillText(series.name,legendX+13,12);legendX+=Math.min(140,series.name.length*6+30);});
}
function renderCharts(){
  const charts=config.charts(result),container=document.getElementById("charts");container.innerHTML="";
  charts.forEach((chart,index)=>{
    const wrap=document.createElement("div");wrap.className="re-chart-wrap";
    const title=document.createElement("div");title.className="re-chart-title";title.textContent=chart.title;
    const canvas=document.createElement("canvas");canvas.className="re-chart";canvas.setAttribute("role","img");canvas.setAttribute("aria-label",chart.title+". "+chart.series.map(s=>s.name).join(", "));
    wrap.append(title,canvas);container.append(wrap);drawChart(canvas,chart);
  });
}
function update(){
  result=config.run(params);
  const metricBox=document.getElementById("metrics");metricBox.innerHTML="";
  config.metrics(result).forEach(([label,value,unit])=>{
    const card=document.createElement("div");card.className="re-metric";
    const name=document.createElement("span");name.textContent=label;
    const number=document.createElement("strong");number.textContent=fmt(value,unit==="%"?2:3)+" "+unit;
    card.append(name,number);metricBox.append(card);
  });
  renderCharts();
  document.getElementById("status").textContent="Simulation updated · model output only.";
}
function renderObservations(){
  const head=document.getElementById("tableHead"),body=document.getElementById("tableBody");
  const columns=["Trial","Recorded at",...config.controls.map(c=>c[1]),...Object.keys(config.observationSummary(result))];
  head.innerHTML="<tr>"+columns.map(x=>"<th>"+x+"</th>").join("")+"</tr>";
  if(!observations.length){body.innerHTML='<tr><td class="re-empty" colspan="'+columns.length+'">No observations recorded yet.</td></tr>';}
  else body.innerHTML=observations.map(row=>"<tr>"+[row.trial,row.time,...config.controls.map(c=>row.parameters[c[0]]),...Object.values(row.results)].map(v=>"<td>"+(typeof v==="number"?fmt(v,4):String(v))+"</td>").join("")+"</tr>").join("");
  document.getElementById("exportCsv").disabled=!observations.length;
  document.getElementById("clearObservations").disabled=!observations.length;
}
document.getElementById("runSimulation").addEventListener("click",update);
document.getElementById("resetParameters").addEventListener("click",()=>{
  config.controls.forEach(([key,,min,max,step,value,unit])=>{
    params[key]=value;const input=document.getElementById("control-"+key);input.value=value;
    document.getElementById("value-"+key).textContent=value+" "+unit;
  });update();
});
document.getElementById("recordObservation").addEventListener("click",()=>{
  observations.push({trial:observations.length+1,time:new Date().toISOString(),parameters:{...params},results:config.observationSummary(result)});
  renderObservations();
});
document.getElementById("clearObservations").addEventListener("click",()=>{observations=[];renderObservations();});
document.getElementById("exportCsv").addEventListener("click",()=>{
  const headers=["trial","recorded_at",...config.controls.map(c=>c[0]),...Object.keys(config.observationSummary(result))];
  const rows=observations.map(row=>[row.trial,row.time,...config.controls.map(c=>row.parameters[c[0]]),...Object.values(row.results)]);
  const csv=[headers,...rows].map(row=>row.map(value=>'"'+String(value??"").replaceAll('"','""')+'"').join(",")).join("\r\n");
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob),anchor=document.createElement("a");
  anchor.href=url;anchor.download="PSC-"+config.code+"-observations.csv";anchor.click();URL.revokeObjectURL(url);
});
const quizForm=document.getElementById("quizForm");
config.quiz.forEach((question,index)=>{
  const block=document.createElement("fieldset");block.className="re-question";block.style.border="1px solid var(--re-line)";
  const legend=document.createElement("legend");legend.textContent=(index+1)+". "+question[0];legend.style.fontSize="13px";legend.style.fontWeight="700";block.append(legend);
  question[1].forEach((option,optionIndex)=>{
    const label=document.createElement("label");label.className="re-option";
    label.innerHTML='<input type="radio" name="q'+index+'" value="'+optionIndex+'"> '+option;block.append(label);
  });
  quizForm.append(block);
});
quizForm.addEventListener("submit",event=>{
  event.preventDefault();let score=0;
  config.quiz.forEach((q,index)=>{const selected=quizForm.querySelector('input[name="q'+index+'"]:checked');if(selected&&Number(selected.value)===q[2])score++;});
  document.getElementById("quizFeedback").textContent="Score: "+score+" / "+config.quiz.length+". "+config.quiz.map((q,i)=>(i+1)+". "+q[3]).join(" ");
});
update();
renderObservations();
window.addEventListener("resize",()=>renderCharts());
