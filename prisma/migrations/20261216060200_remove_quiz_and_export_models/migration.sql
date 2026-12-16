-- DropForeignKey / DropTables for removed quiz & export modules
DROP TABLE IF EXISTS "QuestionFeedback" CASCADE;
DROP TABLE IF EXISTS "UserQuestionRecord" CASCADE;
DROP TABLE IF EXISTS "Question" CASCADE;
DROP TABLE IF EXISTS "ExportPaper" CASCADE;

-- DropEnum
DROP TYPE IF EXISTS "QuestionType";
DROP TYPE IF EXISTS "FeedbackStatus";
DROP TYPE IF EXISTS "ExportAnswerMode";
DROP TYPE IF EXISTS "ExportFormat";
