from django.db import models
from django.contrib.auth.models import User

class Profile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    is_teacher = models.BooleanField(default=False)
    roll_number = models.CharField(max_length=50, null=True, blank=True)

class Exam(models.Model):
    title = models.CharField(max_length=255)
    teacher = models.ForeignKey(User, on_delete=models.CASCADE, null=True, blank=True)
    scheduled_time = models.DateTimeField(null=True, blank=True)
    duration_minutes = models.IntegerField(default=60)
    # NEW FIELDS REQUIRED FOR PERFECTION
    exam_type = models.CharField(max_length=20, default="mcq") # 'mcq' or 'coding'
    content = models.TextField(default="[]") # Stores the JSON questions

    def __str__(self):
        return self.title
class ExamAttempt(models.Model):
    student = models.ForeignKey(User, on_delete=models.CASCADE)
    exam = models.ForeignKey(Exam, on_delete=models.CASCADE)
    start_time = models.DateTimeField(auto_now_add=True, null=True, blank=True)
    status = models.CharField(max_length=20, default="ongoing") # <--- Ensure this is here

class AIFlag(models.Model):
    attempt = models.ForeignKey(ExamAttempt, on_delete=models.CASCADE, related_name='flags', null=True)
    flag_type = models.CharField(max_length=100)
    timestamp = models.DateTimeField(auto_now_add=True, null=True)
    image_proof = models.TextField(null=True, blank=True)