import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";
import { ensureSeedPdf } from "../src/lib/seed-pdfs";

const prisma = new PrismaClient();

function resolveSeedPassword(
  envKey: string,
  devFallback: string
): { password: string; generated: boolean } {
  const fromEnv = (process.env[envKey] || "").trim();
  if (fromEnv) {
    return { password: fromEnv, generated: false };
  }
  if (process.env.NODE_ENV === "production") {
    return {
      password: randomBytes(12).toString("base64url"),
      generated: true,
    };
  }
  return { password: devFallback, generated: false };
}

interface SeedCourseInput {
  code: string;
  name: string;
  aliases: string[];
  isPublicBase: boolean;
  recommendedSemester: number;
  credits: number;
  description: string;
}

const SEED_COURSES: SeedCourseInput[] = [
  // 全校公共基础课（7门）
  {
    code: "MATH101",
    name: "高等数学（上）",
    aliases: ["高数上", "高数", "微积分上"],
    isPublicBase: true,
    recommendedSemester: 1,
    credits: 5.5,
    description: "极限、导数与微分、中值定理、不定积分与定积分",
  },
  {
    code: "MATH102",
    name: "高等数学（下）",
    aliases: ["高数下", "高数", "微积分下"],
    isPublicBase: true,
    recommendedSemester: 2,
    credits: 5.5,
    description: "空间解析几何、多元函数微积分、重积分、曲线曲面积分与无穷级数",
  },
  {
    code: "MATH201",
    name: "线性代数",
    aliases: ["线代", "线代A"],
    isPublicBase: true,
    recommendedSemester: 2,
    credits: 2.5,
    description: "行列式、矩阵、线性方程组、向量空间、特征值与二次型",
  },
  {
    code: "MATH202",
    name: "概率论与数理统计",
    aliases: ["概率论", "概统"],
    isPublicBase: true,
    recommendedSemester: 3,
    credits: 3.0,
    description: "随机事件与概率、随机变量分布、数字特征、参数估计与假设检验",
  },
  {
    code: "PHYS101",
    name: "大学物理",
    aliases: ["大物", "大学物理上", "大学物理下"],
    isPublicBase: true,
    recommendedSemester: 2,
    credits: 4.0,
    description: "力学、热学、电磁学、振动与波动、光学及近代物理基础",
  },
  {
    code: "ENGL101",
    name: "大学英语",
    aliases: ["大英", "四六级", "英语"],
    isPublicBase: true,
    recommendedSemester: 1,
    credits: 3.0,
    description: "读写译综合英语能力与期末听力阅读强化",
  },
  {
    code: "POLI101",
    name: "思想政治理论课",
    aliases: ["思政", "马原", "毛概", "近代史", "思修", "习概"],
    isPublicBase: true,
    recommendedSemester: 1,
    credits: 3.0,
    description: "包含思修、中国近现代史纲要、马原、毛概等公共思政课资料",
  },

  // 软件工程专业核心课（14门）
  {
    code: "SE101",
    name: "离散数学",
    aliases: ["离散", "离散数学A"],
    isPublicBase: false,
    recommendedSemester: 2,
    credits: 4.0,
    description: "命题逻辑、谓词逻辑、集合与关系、图论及代数系统",
  },
  {
    code: "SE102",
    name: "C/C++ 程序设计",
    aliases: ["C语言", "C++", "高程", "程序设计基础"],
    isPublicBase: false,
    recommendedSemester: 1,
    credits: 4.0,
    description: "指针、结构体、面向对象基础、STL 与上机编程题",
  },
  {
    code: "SE201",
    name: "Java 面向对象程序设计",
    aliases: ["Java", "面向对象"],
    isPublicBase: false,
    recommendedSemester: 3,
    credits: 3.5,
    description: "封装继承多态、异常、集合框架、IO 流与多线程基础",
  },
  {
    code: "SE202",
    name: "数据结构与算法",
    aliases: ["数据结构", "数构", "DS"],
    isPublicBase: false,
    recommendedSemester: 3,
    credits: 4.0,
    description: "线性表、栈队列、树与二叉树、图论算法、查找与排序",
  },
  {
    code: "SE203",
    name: "数字逻辑",
    aliases: ["数电", "数字电路"],
    isPublicBase: false,
    recommendedSemester: 3,
    credits: 3.0,
    description: "逻辑门、卡诺图化简、组合逻辑与时序逻辑电路设计",
  },
  {
    code: "SE204",
    name: "计算机组成原理",
    aliases: ["计组", "组成原理"],
    isPublicBase: false,
    recommendedSemester: 4,
    credits: 4.0,
    description: "数据表示与运算、存储系统、指令系统、CPU 与总线 IO",
  },
  {
    code: "SE301",
    name: "操作系统",
    aliases: ["OS", "操统"],
    isPublicBase: false,
    recommendedSemester: 4,
    credits: 4.0,
    description: "进程线程调度、同步互斥、死锁、内存分页与文件系统",
  },
  {
    code: "SE302",
    name: "计算机网络",
    aliases: ["计网", "网络"],
    isPublicBase: false,
    recommendedSemester: 5,
    credits: 3.5,
    description: "TCP/IP 五层模型、子网划分、路由协议、HTTP 与网络安全",
  },
  {
    code: "SE303",
    name: "数据库原理",
    aliases: ["数据库", "SQL", "DB"],
    isPublicBase: false,
    recommendedSemester: 4,
    credits: 3.5,
    description: "关系代数、SQL 编写、范式分解、事务并发控制与恢复",
  },
  {
    code: "SE304",
    name: "软件工程导论",
    aliases: ["软工", "软件工程", "软工导论"],
    isPublicBase: false,
    recommendedSemester: 4,
    credits: 3.0,
    description: "软件生命周期、敏捷开发、UML 建模与项目管理基础",
  },
  {
    code: "SE305",
    name: "软件需求工程",
    aliases: ["需求工程", "软件需求"],
    isPublicBase: false,
    recommendedSemester: 5,
    credits: 2.5,
    description: "需求获取、用例分析、需求规格说明书与需求变更控制",
  },
  {
    code: "SE306",
    name: "软件设计与体系结构",
    aliases: ["软件架构", "设计模式", "体系结构"],
    isPublicBase: false,
    recommendedSemester: 5,
    credits: 3.0,
    description: "23 种设计模式、MVC/微服务架构风格与模块解耦实践",
  },
  {
    code: "SE307",
    name: "软件质量保证与测试",
    aliases: ["软件测试", "软测", "SQA"],
    isPublicBase: false,
    recommendedSemester: 6,
    credits: 2.5,
    description: "黑盒/白盒测试用例设计、覆盖率准则与自动化测试",
  },
  {
    code: "SE308",
    name: "算法设计与分析",
    aliases: ["算法", "算分", "算法分析"],
    isPublicBase: false,
    recommendedSemester: 5,
    credits: 3.0,
    description: "分治、贪心、动态规划、回溯分支限界与 NP 完全性",
  },
];

async function main() {
  // 开启 pg_trgm 扩展，支持后续中文与课程简称模糊搜索
  await prisma.$executeRawUnsafe(`CREATE EXTENSION IF NOT EXISTS pg_trgm;`);

  // 1. 学校：青岛理工大学
  const qut = await prisma.school.upsert({
    where: { code: "qut" },
    update: {
      name: "青岛理工大学",
      shortName: "青理工",
      emailDomain: "qut.edu.cn",
      isActive: true,
      sortOrder: 1,
    },
    create: {
      code: "qut",
      name: "青岛理工大学",
      shortName: "青理工",
      emailDomain: "qut.edu.cn",
      isActive: true,
      sortOrder: 1,
    },
  });

  // 2. 校区：黄岛 / 市北 / 临沂
  const huangdao = await prisma.campus.upsert({
    where: { schoolId_code: { schoolId: qut.id, code: "huangdao" } },
    update: { name: "黄岛校区", isDefault: true, sortOrder: 1 },
    create: {
      schoolId: qut.id,
      code: "huangdao",
      name: "黄岛校区",
      isDefault: true,
      sortOrder: 1,
    },
  });

  await prisma.campus.upsert({
    where: { schoolId_code: { schoolId: qut.id, code: "shibei" } },
    update: { name: "市北校区", isDefault: false, sortOrder: 2 },
    create: {
      schoolId: qut.id,
      code: "shibei",
      name: "市北校区",
      isDefault: false,
      sortOrder: 2,
    },
  });

  await prisma.campus.upsert({
    where: { schoolId_code: { schoolId: qut.id, code: "linyi" } },
    update: { name: "临沂校区", isDefault: false, sortOrder: 3 },
    create: {
      schoolId: qut.id,
      code: "linyi",
      name: "临沂校区",
      isDefault: false,
      sortOrder: 3,
    },
  });

  // 3. 学院：全校公共基础部 & 信息与控制工程学院
  await prisma.college.upsert({
    where: { schoolId_code: { schoolId: qut.id, code: "public-base" } },
    update: { name: "全校公共基础部", isPublicBase: true, sortOrder: 1 },
    create: {
      schoolId: qut.id,
      code: "public-base",
      name: "全校公共基础部",
      isPublicBase: true,
      sortOrder: 1,
    },
  });

  const iceCollege = await prisma.college.upsert({
    where: { schoolId_code: { schoolId: qut.id, code: "ice" } },
    update: { name: "信息与控制工程学院", isPublicBase: false, sortOrder: 2 },
    create: {
      schoolId: qut.id,
      code: "ice",
      name: "信息与控制工程学院",
      isPublicBase: false,
      sortOrder: 2,
    },
  });

  // 4. 专业：软件工程（黄岛校区）
  const seMajor = await prisma.major.upsert({
    where: { schoolId_code: { schoolId: qut.id, code: "software-engineering" } },
    update: {
      name: "软件工程",
      collegeId: iceCollege.id,
      campusId: huangdao.id,
      sortOrder: 1,
    },
    create: {
      schoolId: qut.id,
      collegeId: iceCollege.id,
      campusId: huangdao.id,
      code: "software-engineering",
      name: "软件工程",
      sortOrder: 1,
    },
  });

  // 5. 课程及专业多对多关联
  for (const item of SEED_COURSES) {
    const course = await prisma.course.upsert({
      where: { schoolId_code: { schoolId: qut.id, code: item.code } },
      update: {
        name: item.name,
        aliases: item.aliases,
        isPublicBase: item.isPublicBase,
        credits: item.credits,
        description: item.description,
        campusId: item.isPublicBase ? null : huangdao.id,
        isApproved: true,
      },
      create: {
        schoolId: qut.id,
        campusId: item.isPublicBase ? null : huangdao.id,
        code: item.code,
        name: item.name,
        aliases: item.aliases,
        isPublicBase: item.isPublicBase,
        credits: item.credits,
        description: item.description,
        isApproved: true,
      },
    });

    await prisma.courseMajor.upsert({
      where: {
        courseId_majorId: {
          courseId: course.id,
          majorId: seMajor.id,
        },
      },
      update: {
        recommendedSemester: item.recommendedSemester,
      },
      create: {
        courseId: course.id,
        majorId: seMajor.id,
        recommendedSemester: item.recommendedSemester,
      },
    });
  }

  // 6. 默认站点配置
  await prisma.siteConfig.deleteMany({
    where: {
      key: { in: ["daily_export_limit", "admin_daily_export_limit"] },
    },
  });

  const defaultConfigs = [
    {
      key: "daily_download_limit",
      valueJson: { limit: 5 },
      description: "普通用户每日默认下载资料次数上限",
    },
    {
      key: "admin_daily_download_limit",
      valueJson: { limit: 20 },
      description: "普通管理员每日默认下载资料次数上限",
    },
    {
      key: "ai_enabled",
      valueJson: { enabled: false },
      description: "是否启用阿里云百炼 AI 审核与辅助功能",
    },
    {
      key: "donation_config",
      valueJson: {
        wechatQrUrl: "",
        alipayQrUrl: "",
        afdianUrl: "",
        monthlyBillNote: "服务器与存储由青理工同学自费维护，后续将按月公示账单。",
      },
      description: "打赏码、爱发电外链及月度账单透明公示",
    },
  ];

  for (const cfg of defaultConfigs) {
    await prisma.siteConfig.upsert({
      where: { key: cfg.key },
      update: {
        description: cfg.description,
      },
      create: {
        key: cfg.key,
        valueJson: cfg.valueJson,
        description: cfg.description,
      },
    });
  }

  // 7. 默认测试角色账号（幂等创建，不覆盖已修改密码；生产环境未配置环境变量时随机生成强密码）
  const existingSuper = await prisma.user.findUnique({
    where: { email: "admin@qut.edu.cn" },
    select: { id: true },
  });
  let superAdmin: { id: string };
  if (existingSuper) {
    superAdmin = await prisma.user.update({
      where: { email: "admin@qut.edu.cn" },
      data: {
        role: "SUPER_ADMIN",
        schoolId: qut.id,
        campusId: huangdao.id,
        majorId: seMajor.id,
        isActive: true,
      },
      select: { id: true },
    });
  } else {
    const superPwd = resolveSeedPassword("SEED_ADMIN_PASSWORD", "Admin123456");
    superAdmin = await prisma.user.create({
      data: {
        email: "admin@qut.edu.cn",
        passwordHash: await hashPassword(superPwd.password),
        nickname: "超级管理员",
        role: "SUPER_ADMIN",
        schoolId: qut.id,
        campusId: huangdao.id,
        majorId: seMajor.id,
      },
      select: { id: true },
    });
    if (superPwd.generated) {
      console.warn(
        `[seed] 已为超级管理员 admin@qut.edu.cn 生成一次性初始密码：${superPwd.password}（请登录后立即修改）`
      );
    }
  }

  const existingManager = await prisma.user.findUnique({
    where: { email: "manager@qut.edu.cn" },
    select: { id: true },
  });
  if (existingManager) {
    await prisma.user.update({
      where: { email: "manager@qut.edu.cn" },
      data: {
        role: "ADMIN",
        schoolId: qut.id,
        campusId: huangdao.id,
        majorId: seMajor.id,
        isActive: true,
      },
    });
  } else {
    const mgrPwd = resolveSeedPassword("SEED_MANAGER_PASSWORD", "Manager123");
    await prisma.user.create({
      data: {
        email: "manager@qut.edu.cn",
        passwordHash: await hashPassword(mgrPwd.password),
        nickname: "普通管理员",
        role: "ADMIN",
        schoolId: qut.id,
        campusId: huangdao.id,
        majorId: seMajor.id,
      },
    });
    if (mgrPwd.generated) {
      console.warn(
        `[seed] 已为普通管理员 manager@qut.edu.cn 生成一次性初始密码：${mgrPwd.password}（请登录后立即修改）`
      );
    }
  }

  // 清理旧版测试账号 reviewer@qut.edu.cn（若存在）
  await prisma.user.deleteMany({
    where: { email: "reviewer@qut.edu.cn" },
  });

  // 8. 示例已发布资料（8 份，幂等 upsert，用于验证多维检索与简称搜索）
  const courseList = await prisma.course.findMany({
    where: { schoolId: qut.id },
    select: { id: true, code: true, campusId: true },
  });
  const courseByCode = new Map(courseList.map((c) => [c.code, c]));

  const sampleResources = [
    {
      courseCode: "MATH101",
      title: "2024-2025 学年第一学期《高等数学（上）》期末真题（含官方参考答案）",
      englishTitle: "Calculus I (MATH101) - 2024-2025 Final Exam & Official Key",
      topics: ["Limits & L'Hopital Rule", "Mean Value Theorem", "Definite Integration"],
      description: "涵盖极限计算、洛必达法则、中值定理证明及定积分应用大题。",
      aiSummary: "试卷结构完整清晰，包含 8 道选择填空与 6 道解答证明题，附有逐步评分标准与官方参考答案。",
      academicYear: "2024-2025",
      semester: "FIRST" as const,
      resourceType: "FINAL_EXAM" as const,
      answerType: "OFFICIAL" as const,
      paperType: "A" as const,
      examMode: "CLOSED_BOOK" as const,
      originalFileName: "2024-2025-1-高等数学上-A卷-含答案.pdf",
      fileSize: 2_450_000,
      pageCount: 4,
      fileHash: "seed_qut_math101_2024_final_a",
      downloadCount: 42,
      viewCount: 168,
    },
    {
      courseCode: "PHYS101",
      title: "2023-2024 学年第二学期《大学物理》期末回忆卷与重点公式速记",
      englishTitle: "University Physics (PHYS101) - Final Recall & Formula Sheet",
      topics: ["Rigid Body Rotation", "Gauss Law Electrostatics", "Wave Interference"],
      description: "整理自考后回忆题型，重点覆盖刚体转动、静电场高斯定理与波动光学干涉衍射。",
      aiSummary: "包含 5 道典型计算回忆题及学生整理推导过程，末尾附考前必背 30 个核心公式清单。",
      academicYear: "2023-2024",
      semester: "SECOND" as const,
      resourceType: "FINAL_RECALL" as const,
      answerType: "STUDENT" as const,
      paperType: "GENERAL" as const,
      examMode: "CLOSED_BOOK" as const,
      originalFileName: "2023-2024-2-大学物理-回忆卷及公式.pdf",
      fileSize: 1_820_000,
      pageCount: 4,
      fileHash: "seed_qut_phys101_2023_recall",
      downloadCount: 31,
      viewCount: 129,
    },
    {
      courseCode: "SE202",
      title: "2024-2025 学年《数据结构与算法》期末模拟练习卷（B卷·附代码解析）",
      englishTitle: "Data Structures & Algorithms (SE202) - Mock Exam B",
      topics: ["Binary Tree Traversal", "KMP String Matching", "Dijkstra Shortest Path"],
      description: "覆盖二叉树遍历、KMP 算法、Dijkstra 最短路、拓扑排序与快排/堆排手写模拟。",
      aiSummary: "重点考察手写算法题与时间复杂度分析，所有代码题均附 C/C++ 完整参考实现与边界说明。",
      academicYear: "2024-2025",
      semester: "FIRST" as const,
      resourceType: "MOCK_EXAM" as const,
      answerType: "STUDENT" as const,
      paperType: "B" as const,
      examMode: "CLOSED_BOOK" as const,
      originalFileName: "2024-2025-数据结构与算法-模拟卷B.pdf",
      fileSize: 1_360_000,
      pageCount: 4,
      fileHash: "seed_qut_se202_2024_mock_b",
      downloadCount: 55,
      viewCount: 210,
    },
    {
      courseCode: "SE304",
      title: "《软件工程导论》期末复习提纲与 UML 用例图/类图高频考点笔记",
      englishTitle: "Intro to Software Engineering (SE304) - UML & Review Notes",
      topics: ["Waterfall vs Agile", "Cohesion & Coupling", "UML Use Case & Class Diagrams"],
      description: "汇总瀑布/敏捷模型对比、需求规格要点、内聚耦合判别及 UML 绘图规范。",
      aiSummary: "条理清晰的考前复习思维导图与简答题背诵模板，适合考前 3 天快速过一遍核心概念。",
      academicYear: "2024-2025",
      semester: "SECOND" as const,
      resourceType: "REVIEW_NOTES" as const,
      answerType: "NONE" as const,
      paperType: "GENERAL" as const,
      examMode: "CLOSED_BOOK" as const,
      originalFileName: "软件工程导论-考点提纲与UML笔记.pdf",
      fileSize: 980_000,
      pageCount: 4,
      fileHash: "seed_qut_se304_2024_notes",
      downloadCount: 27,
      viewCount: 96,
    },
    {
      courseCode: "SE302",
      title: "2023-2024 学年《计算机网络》期末真题（含子网划分与 TCP 拥塞控制详解）",
      englishTitle: "Computer Networks (SE302) - Final Exam A & TCP Analysis",
      topics: ["CIDR Subnetting", "OSPF & RIP Routing", "TCP Congestion Control"],
      description: "含 CIDR 子网划分计算、ARP/RIP/OSPF 路由表更新及三次握手/慢开始绘题。",
      aiSummary: "真题原卷清晰度高，学生整理答案详细拆解了子网掩码计算与滑动窗口状态转换。",
      academicYear: "2023-2024",
      semester: "FIRST" as const,
      resourceType: "FINAL_EXAM" as const,
      answerType: "STUDENT" as const,
      paperType: "A" as const,
      examMode: "CLOSED_BOOK" as const,
      originalFileName: "2023-2024-计算机网络-期末真题A卷.pdf",
      fileSize: 2_110_000,
      pageCount: 4,
      fileHash: "seed_qut_se302_2023_final_a",
      downloadCount: 38,
      viewCount: 145,
    },
    {
      courseCode: "SE301",
      title: "《操作系统》期中测验题：进程同步 PV 操作与银行家算法专题",
      englishTitle: "Operating Systems (SE301) - Synchronization & Banker's Algorithm",
      topics: ["PV Semaphore Models", "Deadlock & Banker's Algorithm", "Page Replacement"],
      description: "聚焦生产者-消费者、读者-写者 PV 信号量经典模型与死锁安全性序列判断。",
      aiSummary: "精选 10 道经典 PV 同步大题与 3 道银行家算法例题，附官方参考解题步骤。",
      academicYear: "2024-2025",
      semester: "SECOND" as const,
      resourceType: "MIDTERM_EXAM" as const,
      answerType: "OFFICIAL" as const,
      paperType: "GENERAL" as const,
      examMode: "CLOSED_BOOK" as const,
      originalFileName: "操作系统-PV与银行家算法期中题.pdf",
      fileSize: 1_150_000,
      pageCount: 4,
      fileHash: "seed_qut_se301_2024_midterm",
      downloadCount: 19,
      viewCount: 84,
    },
    {
      courseCode: "SE303",
      title: "《数据库原理》课程设计参考报告与 SQL 范式分解实验模板",
      englishTitle: "Database Principles (SE303) - ER Design & BCNF Lab Template",
      topics: ["ER Diagram Modeling", "BCNF Normalization", "PostgreSQL Triggers & Indexes"],
      description: "包含 E-R 图转关系模式、BCNF 分解过程与完整 PostgreSQL 建表触发器示例。",
      aiSummary: "适合作为数据库课程设计排版与 SQL 规范参考，结构完整，包含需求分析至物理设计章节。",
      academicYear: "历年汇总",
      semester: "ANY" as const,
      resourceType: "LAB_REPORT" as const,
      answerType: "NONE" as const,
      paperType: "GENERAL" as const,
      examMode: "NOT_APPLICABLE" as const,
      originalFileName: "数据库原理-课设报告参考模板.pdf",
      fileSize: 1_640_000,
      pageCount: 5,
      fileHash: "seed_qut_se303_lab_template",
      downloadCount: 23,
      viewCount: 112,
    },
    {
      courseCode: "SE102",
      title: "《C/C++ 程序设计》期末上机机试高频题库课件与指针专题精讲",
      englishTitle: "C/C++ Programming (SE102) - Pointers & Lab Test Slides",
      topics: ["Double Pointers", "Linked List Operations", "File I/O & Debugging"],
      description: "重点梳理二级指针、结构体链表、文件读写及常见上机编译易错点。",
      aiSummary: "课件内容紧凑，包含 18 道典型上机编程题思路与常见段错误排查清单。",
      academicYear: "2024-2025",
      semester: "FIRST" as const,
      resourceType: "SLIDES" as const,
      answerType: "OFFICIAL" as const,
      paperType: "GENERAL" as const,
      examMode: "COMPUTER" as const,
      originalFileName: "C语言与Cpp-指针与上机精讲课件.pdf",
      fileSize: 3_080_000,
      pageCount: 6,
      fileHash: "seed_qut_se102_2024_slides",
      downloadCount: 47,
      viewCount: 193,
    },
  ];

  for (const item of sampleResources) {
    const course = courseByCode.get(item.courseCode);
    if (!course) continue;
    const storageKey = `seed/${item.fileHash}.pdf`;
    const generated = await ensureSeedPdf(storageKey, {
      courseCode: item.courseCode,
      englishTitle: item.englishTitle,
      academicYear: item.academicYear,
      semesterLabel:
        item.semester === "FIRST"
          ? "Term 1"
          : item.semester === "SECOND"
            ? "Term 2"
            : "All Terms",
      paperType: `Paper ${item.paperType}`,
      pageCount: item.pageCount,
      topics: item.topics,
    });

    await prisma.resource.upsert({
      where: { fileHash: item.fileHash },
      update: {
        title: item.title,
        description: item.description,
        aiSummary: item.aiSummary,
        academicYear: item.academicYear,
        semester: item.semester,
        resourceType: item.resourceType,
        answerType: item.answerType,
        paperType: item.paperType,
        examMode: item.examMode,
        fileSize: generated.size,
        pageCount: generated.pageCount,
        storageKey,
        previewPdfKey: storageKey,
        status: "PUBLISHED",
      },
      create: {
        schoolId: qut.id,
        campusId: course.campusId,
        courseId: course.id,
        uploaderId: superAdmin.id,
        title: item.title,
        description: item.description,
        aiSummary: item.aiSummary,
        academicYear: item.academicYear,
        semester: item.semester,
        resourceType: item.resourceType,
        answerType: item.answerType,
        paperType: item.paperType,
        examMode: item.examMode,
        originalFileName: item.originalFileName,
        fileExt: "pdf",
        mimeType: "application/pdf",
        fileSize: generated.size,
        fileHash: item.fileHash,
        storageKey,
        previewPdfKey: storageKey,
        pageCount: generated.pageCount,
        status: "PUBLISHED",
        aiRiskLevel: "LOW",
        aiConfidence: 96,
        downloadCount: item.downloadCount,
        viewCount: item.viewCount,
        publishedAt: new Date(),
      },
    });
  }

  console.log(
    `[seed] 完成：已初始化 ${qut.name}（3个校区、软件工程专业、${SEED_COURSES.length} 门课程及默认系统配置）。`
  );
}

main()
  .catch((err) => {
    console.error("[seed] 执行失败:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
