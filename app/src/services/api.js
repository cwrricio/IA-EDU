import axios from "axios";

const API_URL = "http://localhost:8000/api";

// Attach the JWT access token (set at login) to every request — identity comes from
// the token, never a body user_id (ADR-0013). Cleared on logout.
axios.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// On 401, clear the stale session and redirect to login.
axios.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err?.response?.status === 401 && !window.location.pathname.startsWith("/login")) {
      localStorage.removeItem("user");
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

export function storeSession({ user, access_token, refresh_token }) {
  if (user) localStorage.setItem("user", JSON.stringify(user));
  if (access_token) localStorage.setItem("access_token", access_token);
  if (refresh_token) localStorage.setItem("refresh_token", refresh_token);
}

export function clearSession() {
  localStorage.removeItem("user");
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
}

export function currentUser() {
  try { return JSON.parse(localStorage.getItem("user")); } catch { return null; }
}

const api = {
  uploadDocument: async (file) => {
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await axios.post(
        `${API_URL}/upload-document`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );
      return response.data;
    } catch (error) {
      console.error("Error uploading document:", error);
      throw error;
    }
  },

  generateObjectives: async (data) => {
    try {
      const response = await axios.post(`${API_URL}/generate-objectives`, data);
      return response.data;
    } catch (error) {
      console.error("Error generating objectives:", error);
      throw error;
    }
  },

  generateSyllabus: async (data) => {
    try {
      const response = await axios.post(`${API_URL}/generate-syllabus`, data);
      return response.data;
    } catch (error) {
      console.error("Error generating syllabus:", error);
      throw error;
    }
  },

  generateContent: async (data) => {
    try {
      const response = await axios.post(`${API_URL}/generate-content`, data);
      return response.data;
    } catch (error) {
      console.error("Error generating content:", error);
      throw error;
    }
  },

  saveProgress: async (data) => {
    try {
      const response = await axios.post(`${API_URL}/save-progress`, data);
      return response.data;
    } catch (error) {
      console.error("Error saving progress:", error);
      throw error;
    }
  },

  login: async (email, password) => {
    try {
      const response = await axios.post(`${API_URL}/login`, {
        email,
        password,
      });
      return response.data;
    } catch (error) {
      console.error("Login error:", error);
      throw error;
    }
  },

  getAllCourses: async () => {
    try {
      // Limpamos qualquer cache que possa existir
      const response = await axios.get(`${API_URL}/courses`, {
        headers: {
          "Cache-Control": "no-cache",
          Pragma: "no-cache",
          Expires: "0",
        },
      });

      console.log(
        "Cursos brutos recebidos da API:",
        JSON.stringify(response.data)
      );

      // Importante: não modificar os dados originais, apenas garantir que ícones padrão sejam adicionados se estiverem faltando
      if (response.data && response.data.courses) {
        // Não vamos substituir ícones existentes! Apenas adicionar quando não existir
        Object.keys(response.data.courses).forEach((courseId) => {
          const course = response.data.courses[courseId];
          if (!course.icon) {
            console.log(
              `Adicionando ícone padrão para curso ${courseId} que não possui ícone`
            );
            course.icon = "PiStudent";
          } else {
            console.log(`Curso ${courseId} já possui ícone: ${course.icon}`);
          }
        });
      }

      return response.data;
    } catch (error) {
      console.error("Error fetching courses:", error);
      throw error;
    }
  },

  getCoursesByProfessor: async (professorId) => {
    try {
      const response = await axios.get(
        `${API_URL}/courses/professor/${professorId}`
      );
      return response.data;
    } catch (error) {
      console.error("Error fetching professor courses:", error);
      throw error;
    }
  },

  getUserById: async (userId) => {
    try {
      const response = await axios.get(`${API_URL}/users/${userId}`);
      return response.data;
    } catch (error) {
      console.error("Error fetching user details:", error);
      return null;
    }
  },

  generateTitle: async (data) => {
    try {
      const response = await axios.post(`${API_URL}/generate-title`, data);
      return response.data;
    } catch (error) {
      console.error("Error generating title:", error);
      return { title: "Curso Educacional" }; // Título padrão em caso de erro
    }
  },

  generateDescription: async (data) => {
    try {
      const response = await axios.post(
        `${API_URL}/generate-description`,
        data
      );
      return response.data;
    } catch (error) {
      console.error("Error generating description:", error);
      return {
        description:
          "Curso educacional com material didático e recursos interativos.",
      }; // Descrição padrão em caso de erro
    }
  },

  getCourseById: async (courseId) => {
    try {
      const response = await axios.get(`${API_URL}/courses/${courseId}`);

      // Verificar se o curso possui slides
      const courseData = response.data;
      if (
        courseData &&
        courseData.steps &&
        courseData.steps.content &&
        courseData.steps.content.content_items
      ) {
        // O curso já tem os dados que precisamos
        return courseData;
      } else {
        console.warn("Curso encontrado, mas sem conteúdo de slides:", courseId);
        return courseData; // Retornar o que temos, mesmo que incompleto
      }
    } catch (error) {
      console.error("Erro ao buscar dados do curso:", error);
      throw error;
    }
  },

  generateSlides: async (contentItem) => {
    try {
      console.log("Enviando item para geração de slides:", contentItem);

      const response = await axios.post(`${API_URL}/generate-slides`, {
        content_item: contentItem,
      });

      if (!response.data || !response.data.slides) {
        console.warn(
          "API retornou dados inválidos para slides:",
          response.data
        );
        return { slides: [] };
      }

      return response.data;
    } catch (error) {
      console.error("Error generating slides:", error);
      // Retornar slides vazios em caso de erro para não quebrar o fluxo
      return { slides: [] };
    }
  },

  getUserProgressByCourse: async (userId, courseId) => {
    try {
      const response = await axios.get(
        `${API_URL}/user-progress-by-course/${userId}/${courseId}`
      );
      return response.data;
    } catch (error) {
      console.error("Erro ao buscar progresso do usuário:", error);
      return {};
    }
  },

  getUserProgress: async (userId) => {
    try {
      const response = await axios.get(`${API_URL}/user-progress/${userId}`);
      // Não espera mais o campo progress, aceita os dados diretamente
      if (!response.data) {
        console.warn("API retornou dados vazios para progresso do usuário");
        return {};
      }
      return response.data; // Use os dados diretamente
    } catch (error) {
      console.error("Erro ao buscar progresso do usuário:", error);
      return {};
    }
  },

  saveUserProgress: async (data) => {
    try {
      const response = await axios.post(`${API_URL}/user-progress`, data);
      return response.data;
    } catch (error) {
      console.error("Erro ao salvar progresso do usuário:", error);
      throw error;
    }
  },

  regenerateContentSlides: async (context) => {
    try {
      const response = await axios.post(`${API_URL}/generate-slides`, {
        content_item: {
          ...context,
          is_regeneration: true, // Flag para indicar que é uma regeneração
        },
      });

      return {
        slides: response.data.slides || [],
      };
    } catch (error) {
      console.error("Erro ao regenerar slides:", error);
      throw error;
    }
  },

  updateCourse: async (courseId, courseData) => {
    try {
      console.log(`Atualizando curso ${courseId} com dados:`, courseData);
      const response = await axios.post(`${API_URL}/update-course`, courseData);

      // Importante: log completo da resposta para análise
      console.log("Curso atualizado com sucesso:", response.data);

      // Ao atualizar um curso, invalidamos qualquer cache
      await axios.get(`${API_URL}/courses?_=${new Date().getTime()}`);

      return response.data;
    } catch (error) {
      console.error("Error updating course:", error);
      throw error;
    }
  },

  updateCourseTitleAndDescription: async (courseId, title, description) => {
    try {
      // Configuração específica do Axios para lidar com possíveis problemas de CORS
      const response = await axios.post(
        `${API_URL}/update-course-metadata`,
        {
          course_id: courseId,
          title: title,
          description: description,
        },
        {
          // Adicionar cabeçalhos que podem ajudar com problemas de CORS
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          // Aumentar o timeout para dar tempo ao servidor de processar
          timeout: 10000,
          // Permitir credenciais para CORS se necessário
          withCredentials: true,
        }
      );
      return response.data;
    } catch (error) {
      // Melhorar o log de erros para depuração
      if (error.response) {
        // O servidor respondeu com um código de status fora do intervalo 2xx
        console.error(
          "Erro do servidor:",
          error.response.status,
          error.response.data
        );
      } else if (error.request) {
        // A requisição foi feita mas não houve resposta
        console.error("Sem resposta do servidor:", error.request);
      } else {
        // Erro na configuração da requisição
        console.error("Erro na requisição:", error.message);
      }
      throw error;
    }
  },

  updateCourseLastAccessed: async (userId, courseId) => {
    try {
      const response = await axios.post(`${API_URL}/update-course-access`, {
        user_id: userId,
        course_id: courseId,
        timestamp: Math.floor(Date.now() / 1000), // Timestamp atual em segundos
      });
      return response.data;
    } catch (error) {
      console.error("Erro ao atualizar último acesso do curso:", error);
      // Não lançar erro para não interromper a navegação do usuário
      return { success: false };
    }
  },

  getAllUsers: async () => {
    try {
      const response = await axios.get(`${API_URL}/users`);
      return response.data.users || [];
    } catch (error) {
      console.error("Erro ao buscar usuários:", error);
      return [];
    }
  },

  // --- Educator BYO key + image policy (ADR-0011) ---
  getKeyMeta: async () => (await axios.get(`${API_URL}/keys`)).data,
  saveKey: async (data) => (await axios.post(`${API_URL}/keys`, data)).data,
  validateKey: async (data) => (await axios.post(`${API_URL}/keys/validate`, data)).data,
  getImagePrefs: async () => (await axios.get(`${API_URL}/image-prefs`)).data,
  setImagePrefs: async (generate_images) =>
    (await axios.post(`${API_URL}/image-prefs`, { generate_images })).data,

  // --- catalog (#19): caller's own paths / enrolled paths, from Postgres ---
  // --- profile / notifications / performance (self-service) ---
  getProfile: async () => (await axios.get(`${API_URL}/me/profile`)).data,
  updateProfile: async (data) => (await axios.patch(`${API_URL}/me/profile`, data)).data,
  uploadAvatar: async (file) => {
    const fd = new FormData(); fd.append("file", file);
    return (await axios.post(`${API_URL}/me/avatar`, fd, { headers: { "Content-Type": "multipart/form-data" } })).data;
  },
  getNotifications: async () => (await axios.get(`${API_URL}/me/notifications`)).data,
  markNotifications: async (id) => (await axios.post(`${API_URL}/me/notifications/read`, id ? { id } : {})).data,
  getPerformance: async () => (await axios.get(`${API_URL}/me/performance`)).data,

  getMyPaths: async () => (await axios.get(`${API_URL}/my/paths`)).data.paths,
  getMyEnrollments: async (archived = false) =>
    (await axios.get(`${API_URL}/my/enrollments`, { params: { archived } })).data.enrollments,
  archiveEnrollment: async (enrollmentId, archived = true) =>
    (await axios.put(`${API_URL}/enrollments/${enrollmentId}/archive`, { archived })).data,
  getClassStats: async () => (await axios.get(`${API_URL}/my/class-stats`)).data.stats,
  getPathShare: async (pathId) => (await axios.get(`${API_URL}/paths/${pathId}/share`)).data,
  joinByCode: async (code) => (await axios.post(`${API_URL}/join`, { code })).data,
  getMyBriefings: async () => (await axios.get(`${API_URL}/my/briefings`)).data.briefings,
  resolveBriefing: async (id) => (await axios.patch(`${API_URL}/briefings/${id}/resolve`)).data,
  clusterApproaches: async () => (await axios.post(`${API_URL}/my/cluster-approaches`)).data,

  // --- runtime (#10/#11/#12): the learner plays a Block ---
  getPathBlocks: async (pathId) => (await axios.get(`${API_URL}/paths/${pathId}/blocks`)).data,
  getEnrollmentBlocks: async (enrollmentId) =>
    (await axios.get(`${API_URL}/enrollments/${enrollmentId}/blocks`)).data,
  setPrerequisite: async (pathId, enabled) =>
    (await axios.put(`${API_URL}/paths/${pathId}/prerequisite`, { enabled })).data,
  setBlankPolicy: async (pathId, enabled) =>
    (await axios.put(`${API_URL}/paths/${pathId}/blank-policy`, { enabled })).data,
  getPathAttemptDetail: async (pathId) =>
    (await axios.get(`${API_URL}/my/paths/${pathId}/detail`)).data,
  getBlock: async (enrollmentId, blockId) =>
    (await axios.get(`${API_URL}/enrollments/${enrollmentId}/blocks/${blockId}`)).data,
  submitDiagnostic: async (enrollmentId, blockId, selected) =>
    (await axios.post(`${API_URL}/enrollments/${enrollmentId}/blocks/${blockId}/diagnostic`, { selected })).data,
  submitEvaluative: async (enrollmentId, blockId, selected) =>
    (await axios.post(`${API_URL}/enrollments/${enrollmentId}/blocks/${blockId}/evaluative`, { selected })).data,
  regenerateBlock: async (enrollmentId, blockId) =>
    (await axios.post(`${API_URL}/enrollments/${enrollmentId}/blocks/${blockId}/regenerate`)).data,

  // --- authoring (#21): create trilha, generate blocks, edit Base Version ---
  createPath: async (data) => (await axios.post(`${API_URL}/paths`, data)).data,
  generateBlocks: async (pathId, body = {}) =>
    (await axios.post(`${API_URL}/paths/${pathId}/generate-blocks`, body, { timeout: 180000 })).data,
  getBlockSlides: async (blockId) => (await axios.get(`${API_URL}/blocks/${blockId}`)).data,
  saveBlockSlides: async (blockId, slides) =>
    (await axios.put(`${API_URL}/blocks/${blockId}/slides`, { slides })).data,
  addBlockSlide: async (blockId, body = {}) =>
    (await axios.post(`${API_URL}/blocks/${blockId}/slide`, body)).data,
  deleteBlockSlide: async (slideId) =>
    (await axios.delete(`${API_URL}/slides/${slideId}`)).data,
  detachSlideImage: async (slideId, imageId) =>
    (await axios.delete(`${API_URL}/slides/${slideId}/images/${imageId}`)).data,
  generateSlideImage: async (slideId, prompt) =>
    (await axios.post(`${API_URL}/slides/${slideId}/image`, { prompt }, { timeout: 120000 })).data,
  uploadSlideImage: async (slideId, file) => {
    const fd = new FormData();
    fd.append("file", file);
    return (await axios.post(`${API_URL}/slides/${slideId}/image/upload`, fd,
      { timeout: 60000, headers: { "Content-Type": "multipart/form-data" } })).data;
  },

  // --- HITL authoring (#7/#22): Source upload + Agent suggestions + Curation Gate ---
  uploadSource: async (file) => {
    const fd = new FormData();
    fd.append("file", file);
    return (await axios.post(`${API_URL}/sources`, fd, { timeout: 120000, headers: { "Content-Type": "multipart/form-data" } })).data;
  },
  getPathDetail: async (pathId) => (await axios.get(`${API_URL}/paths/${pathId}`)).data,
  discardPath: async (pathId) => (await axios.delete(`${API_URL}/paths/${pathId}`)).data,
  suggestObjectives: async (pathId, context) =>
    (await axios.post(`${API_URL}/paths/${pathId}/suggest-objectives`, { context }, { timeout: 120000 })).data,
  saveObjectives: async (pathId, objectives) =>
    (await axios.put(`${API_URL}/paths/${pathId}/objectives`, { objectives })).data,
  suggestTopics: async (pathId, context, objectives) =>
    (await axios.post(`${API_URL}/paths/${pathId}/suggest-topics`, { context, objectives }, { timeout: 120000 })).data,
  saveTopics: async (pathId, topics) =>
    (await axios.put(`${API_URL}/paths/${pathId}/topics`, { topics })).data,
  publishPath: async (pathId) => (await axios.post(`${API_URL}/paths/${pathId}/publish`)).data,
  setPathStatus: async (pathId, status) =>
    (await axios.put(`${API_URL}/paths/${pathId}/status`, { status })).data,
};

export default api;
