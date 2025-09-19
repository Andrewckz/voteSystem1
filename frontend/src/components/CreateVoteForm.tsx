"use client";

import { useState } from "react";
import { useVoteStore, CreateVoteData } from "@/stores/voteStore";
import { useUserStore } from "@/stores/userStore";

interface CreateVoteFormProps {
  onClose: () => void;
}

export default function CreateVoteForm({ onClose }: CreateVoteFormProps) {
  const [formData, setFormData] = useState<CreateVoteData>({
    title: "",
    description: "",
    optionTexts: ["", ""],
    expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days from now
  });
  const { createVote, loading } = useVoteStore();
  const { currentUser } = useUserStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      alert("Please enter a title");
      return;
    }

    const validOptions = formData.optionTexts.filter((option) => option.trim());
    if (validOptions.length < 2) {
      alert("Please enter at least 2 options");
      return;
    }

    try {
      if (!currentUser) {
        alert("请先在右侧创建或选择一个用户");
        return;
      }
      await createVote({
        ...formData,
        optionTexts: validOptions,
        voterId: currentUser.userId,
      });
      onClose();
    } catch (error) {
      console.error("Failed to create vote:", error);
    }
  };

  const addOption = () => {
    setFormData((prev) => ({
      ...prev,
      optionTexts: [...prev.optionTexts, ""],
    }));
  };

  const removeOption = (index: number) => {
    if (formData.optionTexts.length > 2) {
      setFormData((prev) => ({
        ...prev,
        optionTexts: prev.optionTexts.filter((_, i) => i !== index),
      }));
    }
  };

  const updateOption = (index: number, value: string) => {
    setFormData((prev) => ({
      ...prev,
      optionTexts: prev.optionTexts.map((option, i) =>
        i === index ? value : option
      ),
    }));
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">Create New Vote</h2>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label
            htmlFor="title"
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            Title *
          </label>
          <input
            type="text"
            id="title"
            value={formData.title}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, title: e.target.value }))
            }
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent text-black"
            placeholder="Enter vote title"
            required
          />
        </div>

        <div>
          <label
            htmlFor="description"
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            Description
          </label>
          <textarea
            id="description"
            value={formData.description}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, description: e.target.value }))
            }
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent text-black"
            rows={3}
            placeholder="Enter vote description (optional)"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Options *
          </label>
          <div className="space-y-3">
            {formData.optionTexts.map((option, index) => (
              <div key={index} className="flex items-center space-x-2">
                <input
                  type="text"
                  value={option}
                  onChange={(e) => updateOption(index, e.target.value)}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent text-black"
                  placeholder={`Option ${index + 1}`}
                  required
                />
                {formData.optionTexts.length > 2 && (
                  <button
                    type="button"
                    onClick={() => removeOption(index)}
                    className="text-red-500 hover:text-red-700 p-1"
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={addOption}
              className="text-primary-600 hover:text-primary-700 text-sm font-medium"
            >
              + Add Option
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="expiresAt"
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            Expiration Date
          </label>
          <input
            type="datetime-local"
            id="expiresAt"
            value={new Date(formData.expiresAt).toISOString().slice(0, 16)}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                expiresAt: new Date(e.target.value).getTime(),
              }))
            }
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent text-black"
            min={new Date().toISOString().slice(0, 16)}
          />
        </div>

        <div className="flex justify-end space-x-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="bg-primary-600 hover:bg-primary-700 disabled:bg-gray-300 text-white font-medium py-2 px-6 rounded-lg transition-colors"
          >
            {loading ? "Creating..." : "Create Vote"}
          </button>
        </div>
      </form>
    </div>
  );
}
