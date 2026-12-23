// What each country is compared on. `metrics` are columns of the Anthropic
// Economic Index; grouped ones are added together. `fact` finishes the sentence
// "In <country>, 43% of chats ..."
const art = (...names) => names.map((n) => `artifact_${n}_pct`);

export const FEATURES = [
  { id: 'work', group: 'use', metrics: ['use_case_work_pct'], fact: 'are for work' },
  { id: 'personal', group: 'use', metrics: ['use_case_personal_pct'], fact: 'are personal' },
  { id: 'school', group: 'use', metrics: ['use_case_coursework_pct'], fact: 'are for school' },
  { id: 'code', group: 'make', metrics: art('app_or_website', 'code_fix_or_debug', 'config_or_infra', 'script_or_snippet', 'sql_or_database_query', 'ml_or_ai_system', 'ui_or_design_mockup'), fact: 'make apps or code' },
  { id: 'games', group: 'make', metrics: art('game_or_interactive'), fact: 'make games' },
  { id: 'writing', group: 'make', metrics: art('creative_writing', 'blog_or_article', 'email_or_message', 'marketing_or_social_content', 'translation'), fact: 'are about writing' },
  { id: 'docs', group: 'make', metrics: art('document_or_report', 'presentation_or_slides', 'resume_or_job_application', 'academic_paper_or_thesis'), fact: 'make documents or slides' },
  { id: 'learning', group: 'make', metrics: art('explanation_or_answer', 'educational_material'), fact: 'explain something' },
  { id: 'data', group: 'make', metrics: art('data_or_spreadsheet', 'chart_or_visualization', 'math_or_calculation', 'analysis_or_summary'), fact: 'work on data or math' },
  { id: 'plans', group: 'make', metrics: art('advice_or_recommendation', 'plan_or_strategy', 'idea_or_brainstorm', 'recipe_or_meal_plan'), fact: 'ask for advice or plans' },
  { id: 'art', group: 'make', metrics: art('image_or_graphic', 'video_or_animation', 'audio_or_music'), fact: 'make images, video or music' },
  { id: 'directive', group: 'how', metrics: ['collaboration_directive_pct'], fact: 'hand Claude the whole job' },
  { id: 'iteration', group: 'how', metrics: ['collaboration_task_iteration_pct'], fact: 'go back and forth until it is right' },
  { id: 'feedback', group: 'how', metrics: ['collaboration_feedback_loop_pct'], fact: 'paste errors back until it works' },
  { id: 'teach', group: 'how', metrics: ['collaboration_learning_pct'], fact: 'ask Claude to teach' },
  { id: 'check', group: 'how', metrics: ['collaboration_validation_pct'], fact: 'ask Claude to check work' },
  { id: 'intensity', group: 'intensity', metrics: ['usage_per_capita_index'], fact: null },
];
