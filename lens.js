import * as T from "./assets/three-r170.js?v=3";

// Resolve the depth buffer once. Keep the HUD in HTML so the lens never
// softens labels, controls or a story. The focus distance follows the rig.
export function makeLens(renderer, camera) {
  const target = new T.WebGLRenderTarget(1, 1, {
    samples: 4,
    depthTexture: new T.DepthTexture(1, 1),
  });
  const uniforms = {
    frame: { value: target.texture },
    depth: { value: target.depthTexture },
    size: { value: new T.Vector2() },
    clip: { value: new T.Vector2(camera.near, camera.far) },
    focus: { value: 7 },
    aperture: { value: 1 },
  };
  const pass = new T.Scene();
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const material = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    depthTest: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D frame, depth;
      uniform vec2 size, clip;
      uniform float focus, aperture;
      float distanceAt(vec2 p){
        float d=texture2D(depth,p).r;
        return clip.x*clip.y/(clip.y-d*(clip.y-clip.x));
      }
      void main(){
        float z=distanceAt(vUv);
        vec3 color=texture2D(frame,vUv).rgb;
        float blur=smoothstep(.12,1.02,abs(z-focus)/focus);
        float radius=blur*aperture*size.y*(1.+1.9*(1.-smoothstep(.61,.93,z/focus)));
        float shade=0.;
        // Paired opposite samples reject locally flat surfaces, including
        // the path when viewed at grazing angles.
        float angle=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.283;
        vec2 dir=vec2(cos(angle),sin(angle));
        mat2 spin=mat2(-.73737,.67549,-.67549,-.73737);
        vec2 scale=vec2(size.y/size.x,1.)*.34/max(z,4.);
        for(int i=0;i<6;i++) {
          vec2 off=dir*scale*(float(i)+1.)/6.;
          vec2 d=z-vec2(distanceAt(vUv+off),distanceAt(vUv-off));
          shade+=max(0.,dot(clamp(d*12.,-1.,1.)*(1.-smoothstep(.15,.65,abs(d))),vec2(1.))-.14);
          dir=spin*dir;
        }
        float aoFade=(1.-smoothstep(4.,23.,z-focus))*(1.-smoothstep(45.,65.,focus));
        color*=1.-min(.59,shade*.093)*aoFade;
        if(radius>.5){
          float weight=1.;
          for(int i=0;i<24;i++) {
            dir=spin*dir;
            vec2 uv=vUv+dir*sqrt((float(i)+.5)/24.)*radius/size;
            float w=smoothstep(.06,.21,abs(distanceAt(uv)-focus)/focus);
            color+=texture2D(frame,uv).rgb*w;
            weight+=w;
          }
          color/=weight;
        }
        // Gather only bright warm highlights. This adds soft light spill
        // around the indoor lamps without lifting the blue mountain haze.
        vec3 spill=vec3(0.);
        for(int i=0;i<12;i++){
          dir=spin*dir;
          vec3 tap=texture2D(frame,vUv+dir*vec2(size.y/size.x,1.)*(.003+.0022*float(i))).rgb;
          spill+=tap*smoothstep(.58,.99,tap.r)*smoothstep(.19,.54,tap.g)*smoothstep(.05,.42,tap.r-tap.b);
        }
        color+=spill*vec3(.018,.014,.009)*(1.-color);
        vec2 edge=vUv-.5;
        color*=1.045-.33*dot(edge,edge);
        float luma=dot(color,vec3(.2126,.7152,.0722));
        color=mix(vec3(luma),color,1.08);
        color+=vec3(.009,.012,.032)*(1.-smoothstep(.02,.45,luma));
        color*=vec3(1.028,1.,.989);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
  pass.add(new T.Mesh(new T.PlaneGeometry(2, 2), material));
  return {
    resize() {
      const size = renderer.getDrawingBufferSize(uniforms.size.value);
      target.setSize(size.x, size.y);
    },
    render(scene, distance, zoom) {
      uniforms.focus.value = distance;
      uniforms.aperture.value = 0.0028 * (1 - zoom);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(pass, ortho);
    },
  };
}
