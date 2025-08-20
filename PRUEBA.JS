import React, { useState } from 'react';

// --- Componentes Reutilizables ---
// Estos componentes ayudan a mantener el código limpio y organizado.
// En una aplicación más grande, cada uno estaría en su propio archivo.

/**
 * Componente Card: Un contenedor estilizado para agrupar contenido.
 * @param {{ title: string, children: React.ReactNode }} props
 */
const Card = ({ title, children }) => (
  <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-200">
    <h2 className="text-2xl font-bold text-gray-800 mb-4 border-b pb-2">{title}</h2>
    {children}
  </div>
);

/**
 * Componente Input: Un campo de formulario estandarizado con manejo de errores.
 * @param {object} props - Propiedades del input como id, label, type, value, etc.
 */
const Input = ({ id, label, type = 'text', value, onChange, error, ...props }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1">
      {label}
    </label>
    <input
      type={type}
      id={id}
      name={id}
      value={value}
      onChange={onChange}
      className={`w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-green-500 transition duration-150 ${
        error ? 'border-red-500 ring-red-500' : 'border-gray-300'
      }`}
      {...props}
    />
    {error && <p className="text-red-600 text-xs mt-1">{error}</p>}
  </div>
);

/**
 * Componente Button: Un botón estilizado con estado de deshabilitado.
 * @param {{ children: React.ReactNode, onClick?: () => void, type?: 'button' | 'submit' | 'reset', disabled?: boolean }} props
 */
const Button = ({ children, onClick, type = 'button', disabled = false }) => (
  <button
    type={type}
    onClick={onClick}
    disabled={disabled}
    className="w-full bg-green-600 text-white font-bold py-2.5 px-4 rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-colors duration-200 disabled:bg-gray-400 disabled:cursor-not-allowed"
  >
    {children}
  </button>
);

// --- Componente Principal de la Aplicación ---

export default function App() {
  // Estado para manejar los datos del formulario
  const [formData, setFormData] = useState({
    cultivo: 'Maíz',
    etapaFenologica: 'V4',
    superficie: 10,
    texturaSuelo: 'Franco-arcilloso',
    ph: 6.5,
    mo: 3.5,
    cec: 15,
    ec: 1.2,
    tipoRiego: 'Goteo',
    zonaAgroclimatica: 'Tropical húmedo',
    historial: 'Sin novedades relevantes',
    restriccionesSeguridad: 'Ninguna',
    fechaAnalisis: new Date().toISOString().split('T')[0], // Fecha actual por defecto
    archivoAnalisis: null,
  });
  
  // Estados para la lógica de la aplicación
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [recommendation, setRecommendation] = useState(null);
  const [hitlDecision, setHitlDecision] = useState({ decision: 'Aprobar', notes: '' });
  const [auditLog, setAuditLog] = useState([]);
  const [currentLogId, setCurrentLogId] = useState(null);

  // Maneja los cambios en los campos del formulario
  const handleChange = (e) => {
    const { name, value, type, files } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'file' ? files[0] : value,
    }));
  };
  
  // Valida el formulario antes de enviarlo
  const validateForm = () => {
    const newErrors = {};
    const { ph, mo, cec, fechaAnalisis } = formData;

    if (ph < 0 || ph > 14) newErrors.ph = 'El pH debe estar entre 0 y 14.';
    if (mo < 0 || mo > 100) newErrors.mo = 'La Materia Orgánica (%) debe ser entre 0 y 100.';
    if (cec <= 0) newErrors.cec = 'La CEC debe ser un valor positivo.';
    
    const analysisDate = new Date(fechaAnalisis);
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setFullYear(twelveMonthsAgo.getFullYear() - 1);
    
    if (!fechaAnalisis || analysisDate < twelveMonthsAgo) {
      newErrors.fechaAnalisis = 'El análisis de suelo no puede tener más de 12 meses de antigüedad.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Maneja el envío del formulario con conexión a la API de IA
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsLoading(true);
    setRecommendation(null);
    const startTime = performance.now();
    const newLogId = Date.now();
    setCurrentLogId(newLogId);

    const newLogEntry = {
      id: newLogId,
      date: new Date().toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'medium' }),
      latency: 'Calculando...',
      decision: 'Pendiente',
      notes: '-',
      query: { ...formData }
    };
    setAuditLog(prev => [newLogEntry, ...prev]);

    // --- INICIO DE LA INTEGRACIÓN CON API DE GOOGLE GEMINI ---
    // Se utiliza el modelo Gemini Flash que no requiere una clave de API en este entorno,
    // lo que soluciona los problemas de cuota.
    const apiKey = ""; // La clave es manejada por el entorno.
    const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;

    const prompt = `
      Eres un asistente agronómico experto. Basado en los siguientes datos de un cultivo, genera una recomendación de fertilización y manejo en un solo párrafo conciso y fácil de entender para un agricultor. Los datos son:
      - Cultivo: ${formData.cultivo}
      - Etapa Fenológica: ${formData.etapaFenologica}
      - Superficie: ${formData.superficie} ha
      - Textura del Suelo: ${formData.texturaSuelo}
      - pH: ${formData.ph}
      - Materia Orgánica (MO): ${formData.mo}%
      - Capacidad de Intercambio Catiónico (CEC): ${formData.cec} cmol/kg
      - Conductividad Eléctrica (EC): ${formData.ec} dS/m
      - Tipo de Riego: ${formData.tipoRiego}
      - Zona Agroclimática: ${formData.zonaAgroclimatica}
      - Historial reciente: ${formData.historial}
      - Restricciones: ${formData.restriccionesSeguridad}

      Si el nombre del cultivo parece ser una incoherencia o un dato basura (como la palabra 'Incoherencia'), en lugar de una recomendación, genera una advertencia indicando que los datos son inconsistentes y requieren revisión humana. Empieza la advertencia con 'ADVERTENCIA:'.
    `;
    
    const payload = {
        contents: [{
            role: "user",
            parts: [{ text: prompt }]
        }]
    };

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error.message || `Error de API: ${response.status}`);
      }

      const result = await response.json();
      const aiMessage = result.candidates[0].content.parts[0].text;

      let newRecommendation;
      if (aiMessage.startsWith('ADVERTENCIA:')) {
        newRecommendation = {
          type: 'warning',
          title: '⚠️ Requiere Revisión Humana',
          message: aiMessage.replace('ADVERTENCIA:', '').trim()
        };
      } else {
        newRecommendation = {
          type: 'success',
          title: '✅ Recomendación Generada por IA',
          message: aiMessage
        };
      }
      setRecommendation(newRecommendation);

    } catch (error) {
      console.error("Error al llamar a la API:", error);
      setRecommendation({
        type: 'error',
        title: '❌ Error de Conexión',
        message: `No se pudo generar la recomendación. Revisa la consola para más detalles. (Error: ${error.message})`
      });
    } finally {
      setIsLoading(false);
      const endTime = performance.now();
      const latency = ((endTime - startTime) / 1000).toFixed(2);
      
      setAuditLog(prev => prev.map(log => 
        log.id === newLogId ? { ...log, latency: `${latency}s` } : log
      ));
    }
    // --- FIN DE LA INTEGRACIÓN CON API REAL ---
  };

  // Guarda la decisión del agrónomo (Human-in-the-Loop)
  const handleHitlSave = () => {
    setAuditLog(prev => prev.map(log =>
      log.id === currentLogId
        ? { ...log, decision: hitlDecision.decision, notes: hitlDecision.notes || '-' }
        : log
    ));
    setRecommendation(null);
    setCurrentLogId(null);
    setHitlDecision({ decision: 'Aprobar', notes: '' });
  };

  return (
    <div className="min-h-screen bg-gray-50 font-sans p-4 sm:p-6 md:p-8">
      <div className="max-w-7xl mx-auto">
        <header className="mb-8 text-center">
          <h1 className="text-4xl font-extrabold text-green-800">Asistente Agronómico Inteligente</h1>
          <p className="text-gray-600 mt-2">Optimización de cultivos basada en datos para una agricultura de precisión.</p>
        </header>

        <main className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Columna Izquierda: Formulario de Ingreso */}
          <form onSubmit={handleSubmit} className="space-y-6">
            <Card title="1. Ingreso de Datos del Cultivo">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Input id="cultivo" label="Cultivo" value={formData.cultivo} onChange={handleChange} error={errors.cultivo} placeholder="Ej: Maíz, Arroz, Incoherencia" />
                <Input id="etapaFenologica" label="Etapa Fenológica" value={formData.etapaFenologica} onChange={handleChange} placeholder="Ej: V4, Floración" />
                <Input id="superficie" label="Superficie (ha)" type="number" value={formData.superficie} onChange={handleChange} min="0" />
                <Input id="texturaSuelo" label="Textura del Suelo" value={formData.texturaSuelo} onChange={handleChange} placeholder="Ej: Franco-arcilloso" />
                <Input id="ph" label="pH" type="number" step="0.1" value={formData.ph} onChange={handleChange} error={errors.ph} />
                <Input id="mo" label="Materia Orgánica (%)" type="number" step="0.1" value={formData.mo} onChange={handleChange} error={errors.mo} />
                <Input id="cec" label="CEC (cmol/kg)" type="number" step="0.1" value={formData.cec} onChange={handleChange} error={errors.cec} />
                <Input id="ec" label="EC (dS/m)" type="number" step="0.1" value={formData.ec} onChange={handleChange} />
                <Input id="tipoRiego" label="Tipo de Riego" value={formData.tipoRiego} onChange={handleChange} placeholder="Ej: Goteo, Aspersión" />
                <Input id="zonaAgroclimatica" label="Zona Agroclimática" value={formData.zonaAgroclimatica} onChange={handleChange} placeholder="Ej: Tropical húmedo" />
                <div className="md:col-span-2">
                  <Input id="historial" label="Historial (últimos 90 días)" value={formData.historial} onChange={handleChange} />
                </div>
                <div className="md:col-span-2">
                  <Input id="restriccionesSeguridad" label="Restricciones de Seguridad" value={formData.restriccionesSeguridad} onChange={handleChange} />
                </div>
                <Input id="fechaAnalisis" label="Fecha del Análisis de Suelo" type="date" value={formData.fechaAnalisis} onChange={handleChange} error={errors.fechaAnalisis} />
                <Input id="archivoAnalisis" label="Subir Análisis (Simulado)" type="file" onChange={handleChange} />
                <div className="md:col-span-2 mt-4">
                  <Button type="submit" disabled={isLoading}>
                    {isLoading ? 'Generando Recomendación...' : 'Obtener Recomendación'}
                  </Button>
                </div>
              </div>
            </Card>
          </form>

          {/* Columna Derecha: Resultados y Auditoría */}
          <div className="space-y-8">
            {isLoading && (
              <Card title="Procesando Datos">
                <div className="flex flex-col items-center justify-center p-8 space-y-4">
                  <svg className="animate-spin h-10 w-10 text-green-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <p className="text-lg text-gray-700">Conectando con el asistente de IA...</p>
                </div>
              </Card>
            )}

            {recommendation && (
              <Card title="2. Recomendación del Asistente">
                 <div className={`p-4 rounded-lg ${
                    recommendation.type === 'success' ? 'bg-green-50 border-green-300' :
                    recommendation.type === 'warning' ? 'bg-yellow-50 border-yellow-300' :
                    'bg-red-50 border-red-300'
                  } border-l-4`}>
                    <h3 className={`text-lg font-bold ${
                      recommendation.type === 'success' ? 'text-green-800' :
                      recommendation.type === 'warning' ? 'text-yellow-800' :
                      'text-red-800'
                    }`}>{recommendation.title}</h3>
                    <p className="mt-2 text-gray-700 leading-relaxed">{recommendation.message}</p>
                 </div>
                 
                 {recommendation.type !== 'error' && (
                  <div className="mt-6 pt-6 border-t">
                      <h3 className="text-xl font-bold text-gray-800 mb-3">3. Revisión Humana (HiTL)</h3>
                      <div className="space-y-4">
                        <div>
                          <label htmlFor="decision" className="block text-sm font-medium text-gray-700">Decisión del Agrónomo</label>
                          <select
                            id="decision"
                            value={hitlDecision.decision}
                            onChange={(e) => setHitlDecision({...hitlDecision, decision: e.target.value})}
                            className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-green-500 focus:border-green-500 sm:text-sm rounded-md"
                          >
                            <option>Aprobar</option>
                            <option>Ajustar</option>
                            <option>Rechazar</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="notes" className="block text-sm font-medium text-gray-700">Notas Adicionales</label>
                          <textarea
                            id="notes"
                            rows="3"
                            value={hitlDecision.notes}
                            onChange={(e) => setHitlDecision({...hitlDecision, notes: e.target.value})}
                            className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500"
                            placeholder="Ej: Aumentar dosis de potasio en un 15%..."
                          ></textarea>
                        </div>
                        <Button onClick={handleHitlSave}>Guardar Decisión</Button>
                      </div>
                  </div>
                 )}
              </Card>
            )}

            <Card title="4. Historial de Auditoría">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Fecha</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Latencia</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Decisión</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Notas</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {auditLog.length > 0 ? (
                      auditLog.map(log => (
                        <tr key={log.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">{log.date}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">{log.latency}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm">
                            <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                              log.decision === 'Aprobar' ? 'bg-green-100 text-green-800' : 
                              log.decision === 'Rechazar' ? 'bg-red-100 text-red-800' : 
                              log.decision === 'Ajustar' ? 'bg-yellow-100 text-yellow-800' : 'bg-gray-100 text-gray-800'
                            }`}>
                              {log.decision}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-700 max-w-xs truncate" title={log.notes}>{log.notes}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="4" className="text-center py-8 text-gray-500">No hay consultas registradas todavía.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </main>
      </div>
    </div>
  );
}
