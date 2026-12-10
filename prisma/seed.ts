import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";

const prisma = new PrismaClient();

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
  const defaultConfigs = [
    {
      key: "daily_download_limit",
      valueJson: { limit: 5 },
      description: "普通用户每日默认下载资料次数上限",
    },
    {
      key: "daily_export_limit",
      valueJson: { limit: 3 },
      description: "普通用户每日默认组题导出次数上限",
    },
    {
      key: "admin_daily_download_limit",
      valueJson: { limit: 20 },
      description: "普通管理员每日默认下载资料次数上限",
    },
    {
      key: "admin_daily_export_limit",
      valueJson: { limit: 10 },
      description: "普通管理员每日默认组题导出次数上限",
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

  // 7. 默认测试角色账号（幂等创建，不覆盖已修改密码）
  const superAdminHash = await hashPassword("Admin123456");
  await prisma.user.upsert({
    where: { email: "admin@qut.edu.cn" },
    update: {
      role: "SUPER_ADMIN",
      schoolId: qut.id,
      campusId: huangdao.id,
      majorId: seMajor.id,
      isActive: true,
    },
    create: {
      email: "admin@qut.edu.cn",
      passwordHash: superAdminHash,
      nickname: "超级管理员",
      role: "SUPER_ADMIN",
      schoolId: qut.id,
      campusId: huangdao.id,
      majorId: seMajor.id,
    },
  });

  const managerHash = await hashPassword("Manager123");
  await prisma.user.upsert({
    where: { email: "manager@qut.edu.cn" },
    update: {
      role: "ADMIN",
      schoolId: qut.id,
      campusId: huangdao.id,
      majorId: seMajor.id,
      isActive: true,
    },
    create: {
      email: "manager@qut.edu.cn",
      passwordHash: managerHash,
      nickname: "普通管理员",
      role: "ADMIN",
      schoolId: qut.id,
      campusId: huangdao.id,
      majorId: seMajor.id,
    },
  });

  // 清理旧版测试账号 reviewer@qut.edu.cn（若存在）
  await prisma.user.deleteMany({
    where: { email: "reviewer@qut.edu.cn" },
  });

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
