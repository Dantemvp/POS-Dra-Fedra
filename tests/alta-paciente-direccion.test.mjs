import test from 'node:test';
import assert from 'node:assert/strict';
import { cargarTS } from './helpers/modulo-ts.mjs';
import { validarAltaPaciente, validarEdicionPaciente } from '../src/lib/paciente-edicion.ts';

const id = '00000000-0000-0000-0000-000000000001';
async function acciones(t, campos = []) {
  const escrituras = [];
  const cliente = {
    auth: { async getUser() { return { data: { user: { id: 'sesion-ficticia' } } }; } },
    from(tabla) {
      const consulta = {
        select() { return this; }, eq() { return this; },
        async single() { return { data: tabla === 'tipos_historia' ? { nombre: 'Historia Clínica (NOM-004)' } : { id }, error: null }; },
        insert(datos) { escrituras.push({ tabla, datos }); return this; },
        then(resolve) { return Promise.resolve(resolve({ data: tabla === 'campos_historia' ? campos : null, error: null })); },
      };
      return consulta;
    },
  };
  const cargado = await cargarTS(new URL('../src/app/(app)/pacientes/actions.ts', import.meta.url), {
    'next/cache': { revalidatePath() {} },
    '@/lib/supabase/server': { createClient: async () => cliente },
  });
  t.after(cargado.limpiar);
  return { ...cargado.modulo, escrituras };
}
function formulario(extra = {}) {
  const f = new FormData();
  for (const [k,v] of Object.entries({nombre:'PRUEBA Persona',telefono_wpp:'+52 (668) 123-4567',...extra})) f.set(k,v);
  return f;
}

test('alta exige nombre y WhatsApp; dirección es opcional y se normaliza a null', () => {
  const alta = validarAltaPaciente({ nombre:' PRUEBA Persona ', telefono_wpp:'668 123 4567', direccion:'   ' });
  assert.equal(alta.ok,true); assert.equal(alta.datos.telefono_wpp,'6681234567'); assert.equal(alta.datos.direccion,null);
  for (const telefono_wpp of ['', '  ', 'abc', '668123', '1'.repeat(16)]) {
    const invalida = validarAltaPaciente({nombre:'PRUEBA Persona',telefono_wpp});
    assert.equal(invalida.ok,false); assert.doesNotMatch(invalida.error,/déjalo vacío/);
  }
  assert.equal(validarAltaPaciente({nombre:'',telefono_wpp:'6681234567'}).ok,false);
  assert.equal(validarAltaPaciente({nombre:'PRUEBA',telefono_wpp:'6681234567',direccion:'x'.repeat(1001)}).ok,false);
  assert.equal(validarEdicionPaciente({nombre:'PRUEBA',telefono_wpp:''}).ok,true);
});

test('acción real de alta guarda sin dirección y conserva nombre y WhatsApp válidos', async t => {
  const a = await acciones(t);
  assert.deepEqual(await a.crearPaciente({ok:false},formulario()),{ok:true,id});
  const fila=a.escrituras.find(e=>e.tabla==='pacientes').datos;
  assert.equal(fila.nombre,'PRUEBA Persona');assert.equal(fila.telefono_wpp,'526681234567');assert.equal(fila.direccion,null);
});

test('acción real rechaza WhatsApp vacío y dirección larga antes de insertar', async t => {
  const a = await acciones(t);
  for (const extra of [{telefono_wpp:''},{telefono_wpp:'texto'},{direccion:'x'.repeat(1001)},{nombre:''}]) {
    assert.equal((await a.crearPaciente({ok:false},formulario(extra))).ok,false);
  }
  assert.equal(a.escrituras.length,0);
  await a.crearPaciente({ok:false},formulario({direccion:' Calle ficticia 123 '}));
  assert.equal(a.escrituras[0].datos.direccion,'Calle ficticia 123');
});

test('guardar historia admite dirección opcional y no modifica la ficha del paciente', async t => {
  const campo={id:'direccion-ficticia',etiqueta:'Dirección',tipo_dato:'texto',seccion:'I. Identificación',requerido:false,opciones:null};
  const a=await acciones(t,[campo]);
  for(const datos of [{},{[campo.id]:'Domicilio ficticio'}])assert.equal((await a.crearHistoria(id,'tipo-ficticio',datos)).ok,true);
  assert.equal(a.escrituras.length,2);assert.ok(a.escrituras.every(e=>e.tabla==='historias_clinicas'));
  assert.equal(a.escrituras[1].datos.datos[campo.id],'Domicilio ficticio');
  for(const valor of ['x'.repeat(1001),[],{}]) assert.equal((await a.crearHistoria(id,'tipo-ficticio',{[campo.id]:valor})).ok,false);
  assert.equal(a.escrituras.length,2);
});
