from django.urls import path
from . import views

urlpatterns = [
    # User & Auth
    path('register/', views.register_user, name='register'),
    path('login/', views.login_user, name='login'),
    
    # Exam Management
    path('schedule-exam/', views.schedule_exam, name='schedule-exam'),
    path('get-exams/', views.get_exams, name='get-exams'),
    path('start-exam/', views.start_exam, name='start-exam'),
    
    # 🎯 Enterprise AI Proctoring Engine (UPDATED)
    path('analyze-frame/', views.analyze_frame, name='analyze-frame'),
    path('save-evidence/', views.save_evidence, name='save-evidence'),
    path('log-tab-switch/', views.log_tab_switch, name='log-tab-switch'),
    
    # Teacher Dashboard
    path('get-all-flags/', views.get_all_flags, name='get-all-flags'),
    path('get-student-frames/<int:attempt_id>/', views.get_student_frames, name='get-student-frames'),
    path('clear-logs/', views.clear_all_logs, name='clear-logs'),
]