from rest_framework import serializers
from .models import Profile, Exam, ExamAttempt, AIFlag

class AIFlagSerializer(serializers.ModelSerializer):
    class Meta:
        model = AIFlag
        fields = '__all__'