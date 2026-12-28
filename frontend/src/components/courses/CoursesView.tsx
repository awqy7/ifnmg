"use client";

import { useState, useEffect, useCallback } from "react";
import { BookOpen, FileText, ChevronDown, Download, MessageSquare, Search } from "lucide-react";
import { coursesApi, saveDownloadedFile } from "@/lib/api";
import Markdown from "@/components/Markdown";

interface CoursesViewProps {
  openChat: (courseId?: string) => void;
}

export default function CoursesView({ openChat }: CoursesViewProps) {
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedCourse, setExpandedCourse] = useState<string | null>(null);
  const [courseMaterials, setCourseMaterials] = useState<Record<string, any[]>>({});
  const [loadingMaterials, setLoadingMaterials] = useState<Record<string, boolean>>({});
  const [downloadingMaterial, setDownloadingMaterial] = useState<string | null>(null);
  const [explainingMaterial, setExplainingMaterial] = useState<string | null>(null);
  const [explanations, setExplanations] = useState<Record<string, string>>({});
  const [materialErrors, setMaterialErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const [listErrors, setListErrors] = useState<Record<string, boolean>>({});

  const loadMaterials = useCallback(async (id: string) => {
    setLoadingMaterials(prev => ({ ...prev, [id]: true }));
    setListErrors(prev => ({ ...prev, [id]: false }));
    try {
      const items = await coursesApi.getMaterials(id);
      setCourseMaterials(prev => ({ ...prev, [id]: items }));
    } catch {
      setListErrors(prev => ({ ...prev, [id]: true }));
    } finally {
      setLoadingMaterials(prev => ({ ...prev, [id]: false }));
    }
  }, []);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const crs = await coursesApi.list();
      setCourses(crs);
      setLoading(false);
      if (crs.length > 0) {
        const firstId = crs[0].id;
        setExpandedCourse(firstId);
        void loadMaterials(firstId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível carregar as disciplinas.");
      setLoading(false);
    }
  }, [loadMaterials]);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  const toggleExpand = async (courseId: string) => {
    if (expandedCourse === courseId) {
      setExpandedCourse(null);
      return;
    }
    setExpandedCourse(courseId);
    if (!courseMaterials[courseId] && !loadingMaterials[courseId]) await loadMaterials(courseId);
  };

  const downloadMaterial = async (courseId: string, material: any, fileIndex = 0) => {
    const downloadKey = `${material.id}:${fileIndex}`;
    setDownloadingMaterial(downloadKey);
    setMaterialErrors((current) => ({ ...current, [material.id]: "" }));
    try {
      const download = await coursesApi.downloadMaterial(courseId, material.id, fileIndex);
      saveDownloadedFile(download, material.title || "material");
    } catch (err) {
      setMaterialErrors((current) => ({
        ...current,
        [material.id]: err instanceof Error ? err.message : "Não foi possível baixar o material.",
      }));
    } finally {
      setDownloadingMaterial(null);
    }
  };

  const explainMaterial = async (courseId: string, material: any) => {
    setExplainingMaterial(material.id);
    setMaterialErrors((current) => ({ ...current, [material.id]: "" }));
    try {
      const res = await coursesApi.explainMaterial(courseId, material.id);
      setExplanations((prev) => ({ ...prev, [material.id]: res.explanation }));
    } catch (err) {
      setMaterialErrors((current) => ({
        ...current,
        [material.id]: err instanceof Error ? err.message : "Não foi possível gerar a explicação do material.",
      }));
    } finally {
      setExplainingMaterial(null);
    }
  };

  const filteredCourses = courses.filter((c) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      (c.teacher && c.teacher.toLowerCase().includes(q))
    );
  });

  return (
    <div className="journal">
      <h1>Disciplinas</h1>
      <label className="mt-6 block">
        <span className="inline-flex items-center gap-2"><Search size={16}/>Buscar disciplina ou professor</span>
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} />
      </label>
      <div className="course-list">
        {error ? <div role="alert">{error} <button className="action" onClick={loadCourses}>Tentar novamente</button></div>
          : loading ? <p role="status">Consultando suas disciplinas…</p>
          : !filteredCourses.length ? <p role="status">{query ? "Nenhuma disciplina encontrada. Confira o nome buscado." : "Sincronize o Virtual2 para consultar suas disciplinas."}</p>
          : filteredCourses.map(course => {
            const expanded = course.id === expandedCourse;
            const materials = courseMaterials[course.id] || [];
            return <section key={course.id}>
              <h2>
                <button className="course-toggle" aria-expanded={expanded} onClick={() => toggleExpand(course.id)}>
                  <BookOpen size={21} className="text-campus"/>
                  <span className="flex-1">{course.name}</span>
                  <ChevronDown size={20} className={expanded ? "rotate-180" : ""}/>
                </button>
              </h2>
              <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm text-grafite">
                <span>{course.teacher || "Docente IFNMG"}
                  {course.pending_activities > 0 && <span className="ml-3 text-prazo">{course.pending_activities} pendente{course.pending_activities > 1 && "s"}</span>}
                </span>
                <button className="action" onClick={() => openChat(course.id)}><MessageSquare size={16}/>Perguntar ao tutor</button>
              </div>
              {expanded && (loadingMaterials[course.id] ? <p role="status">Carregando materiais…</p>
                : listErrors[course.id] ? <div role="alert">Não foi possível carregar os materiais. <button className="action" onClick={() => loadMaterials(course.id)}>Tentar novamente</button></div>
                : !materials.length ? <p className="text-sm text-grafite">Ainda não há materiais nesta disciplina.</p>
                : materials.map(mat => {
                  const downloading = downloadingMaterial === mat.id + ":0";
                  const explaining = explainingMaterial === mat.id;
                  return <article className="material" key={mat.id}>
                    <div className="flex flex-wrap items-center justify-between gap-x-5">
                      <h3 className="flex items-center gap-2 font-medium"><FileText size={17}/>{mat.title}
                        {mat.type && <span className="text-xs text-grafite">{mat.type}</span>}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-5">
                        <button className="action" disabled={!!explainingMaterial} onClick={() => explainMaterial(course.id, mat)}>
                          {explaining ? "Preparando explicação…" : "Explicar com IA"}
                        </button>
                        <button className="action" disabled={!!downloadingMaterial} onClick={() => downloadMaterial(course.id, mat)}>
                          <Download size={16}/>{downloading ? "Baixando…" : "Baixar"}
                        </button>
                      </div>
                    </div>
                    {materialErrors[mat.id] && <p role="alert">{materialErrors[mat.id]}</p>}
                    {explanations[mat.id] && <div className="reading"><h4 className="font-semibold">Resumo do tutor</h4><Markdown content={explanations[mat.id]}/></div>}
                  </article>;
                }))}
            </section>;
          })}
      </div>
    </div>
  );
}
